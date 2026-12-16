// routes/ageGateRoutes.js
//
// The two forms behind the age rule: a date of birth, and — when that date is
// 13 to 17 — the guardian declaration that makes an adult the account holder.
//
// Deliberately its own router rather than three more handlers inside
// userRoutes.js. Everything here is new surface; keeping it apart means no
// existing endpoint changed shape on the day this shipped, which is the whole
// safety argument for how this feature was rolled out.
//
// The rule itself is NOT here. It lives in utils/ageGate.js, which these
// handlers call — the same split superCreatorGate.js uses, for the same reason.

const express = require("express");
const { requireAuth } = require("../utils/auth");
const {
  assertAgeAllowed,
  applyDeclaredDob,
  applyGuardianDeclaration,
} = require("../utils/ageGate");
const User = require("../models/User");

const router = express.Router();

/**
 * GET /api/age/status
 *
 * What the client needs to decide which form to show, if any. Read-only and
 * safe to call on any screen that is about to offer a selling action, so the
 * form appears before the user has filled anything in rather than after their
 * submission bounces.
 */
router.get("/status", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("dob accountState ageDeclaredAt guardian idVerification.status")
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, error: "user_not_found" });
    }

    /* Asked with requireIdVerification so this answers the same question the
       selling gates ask. A status call that left it out would clear someone at
       the entry to the flow and let the listing endpoint refuse them four
       screens later — which is the exact ordering this endpoint exists to
       prevent. */
    const gate = await assertAgeAllowed(req.user._id, { requireIdVerification: true });

    return res.json({
      success: true,
      /* `asked` separates "said they are 30" from "has never been asked", which
         look the same from the outside and mean very different things. */
      asked: Boolean(user.ageDeclaredAt),
      accountState: user.accountState || null,
      guardianDeclared: Boolean(user.guardian?.declared),
      idVerificationStatus: user.idVerification?.status || "NONE",
      allowed: gate.ok,
      reason: gate.ok ? null : gate.error,
      message: gate.ok ? null : gate.message,
    });
  } catch (err) {
    console.error("[age] status failed:", err.message);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

/**
 * POST /api/age/declare  { dob: "YYYY-MM-DD" }
 *
 * Answers with what has to happen next rather than just success/failure:
 * "guardian_declaration" sends the client to the second form, "done" lets the
 * action that triggered this carry on, "blocked" ends it.
 */
router.post("/declare", requireAuth, async (req, res) => {
  try {
    const { dob } = req.body || {};

    if (!dob) {
      return res.status(400).json({
        success: false,
        error: "dob_required",
        message: "Enter your date of birth.",
      });
    }

    /* Re-declaring is refused rather than merged. A date of birth that can be
       edited after the fact is not a declaration — somebody who answered 15,
       saw the guardian form and changed it to 25 would walk straight past the
       rule. Correcting a genuine mistake is a support operation, on purpose. */
    const existing = await User.findById(req.user._id).select("ageDeclaredAt").lean();
    if (existing?.ageDeclaredAt) {
      return res.status(409).json({
        success: false,
        error: "already_declared",
        message: "Your date of birth is already on file. Contact Support if it needs correcting.",
      });
    }

    const result = await applyDeclaredDob(req.user._id, dob);

    if (!result.ok) {
      return res.status(result.status || 400).json({
        success: false,
        error: result.error,
        message: result.message,
        next: result.next,
      });
    }

    return res.json({
      success: true,
      state: result.state,
      next: result.next,
    });
  } catch (err) {
    console.error("[age] declare failed:", err.message);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

/**
 * POST /api/age/guardian
 * { guardianName, relationship, disclosureAck, photoAck, taxAck }
 *
 * The adult taking the account on. Only reachable from a declared 13-17 date of
 * birth; utils/ageGate.js enforces that rather than this handler, so the rule
 * cannot be sidestepped by another caller later.
 */
router.post("/guardian", requireAuth, async (req, res) => {
  try {
    const result = await applyGuardianDeclaration(req.user._id, req.body || {});

    if (!result.ok) {
      return res.status(result.status || 400).json({
        success: false,
        error: result.error,
        message: result.message,
      });
    }

    return res.json({ success: true, state: result.state });
  } catch (err) {
    console.error("[age] guardian declaration failed:", err.message);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports = router;
