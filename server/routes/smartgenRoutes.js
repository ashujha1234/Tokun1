// const express = require("express");
// const Smartgen = require("../models/Smartgen");
 
// const { requireAuth } = require("../utils/auth");
// const { ensureMonthlyQuota, spendMonthlyTokens } = require("../utils/quota");
// const multer = require("multer");
// const router = express.Router(); 
// const path = require("path");
// const { PLANS } = require("../config/plans");



// const { spendTokensForIndividual, spendTokensForTeamMember ,spendTokensForOrgOwner} = require("../service/spend");
// const User = require("../models/User");
// const Organization=require("../models/organization")




// // ✨ ADD THIS HELPER (e.g., near the top of the same router file or in a utils file and import it)
// /**
//  * Enforce Smartgen history cap for Free users.
//  * - Keeps only the most recent `cap` docs for the given user.
//  * - Deletes the oldest extras BEFORE creating a new one (prevents race on count==cap).
//  */
// async function enforceSmartgenHistoryLimit(user) {
  
//   const planKey = String(user?.plan || "free").toLowerCase();
//   const plan = PLANS[planKey];

//   // if plan doesn't exist or history is unlimited, skip
//   if (!plan || !plan.historyEntries || plan.historyEntries === "unlimited") return;

//   const cap = plan.historyEntries;
//   const filter = { userId: user._id, orgId: user.orgId || null };
//   const existingCount = await Smartgen.countDocuments(filter);

//   if (existingCount >= cap) {
//     const toDeleteCount = existingCount - cap + 1;
//     const oldest = await Smartgen.find(filter)
//       .sort({ createdAt: 1 })
//       .limit(toDeleteCount)
//       .select({ _id: 1 })
//       .lean();

//     const ids = oldest.map(d => d._id);
//     if (ids.length) {
//       await Smartgen.deleteMany({ _id: { $in: ids } });
//     }
//   }
// }



// // --- Multer setup (local disk) ---
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, path.join(__dirname, "../uploads")); // make sure /uploads exists
//   },
//   filename: function (req, file, cb) {
//     const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
//     cb(null, unique + "-" + file.originalname);
//   },
// });
// const upload = multer({ storage });

// /**
//  * POST /api/smartgen
//  * Body: { inputPrompt, detailedPrompt, attachmentUrl?, tokensUsed }
//  * - tokensUsed is required and comes from frontend (already computed).
//  */

// // --- Create Smartgen (with optional single/multiple files) ---
// router.post("/", requireAuth, upload.array("attachments", 5), async (req, res) => {
//   try {
//     const { inputPrompt, detailedPrompt, tokensUsed } = req.body ?? {};
//     if (!inputPrompt || !detailedPrompt) {
//       return res.status(400).json({ success: false, error: "inputPrompt_and_detailedPrompt_required" });
//     }
//     const amount = Number(tokensUsed);
//     if (!Number.isFinite(amount) || amount <= 0) {
//       return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
//     }

//     //await ensureMonthlyQuota(req.user);
//    // await spendMonthlyTokens(req.user, amount);


//    // Handle IND vs ORG Team Member differently
//    let resuser=null;
//    let org=null;
// if (req.user.userType === "IND") {
//   await enforceSmartgenHistoryLimit(req.user);
// resuser=  await spendTokensForIndividual(req.user._id, amount, "smartgen");


// } else if (req.user.userType === "TM") {
//   org = await Organization.findById(req.user.orgId);
  
//   if(!org.plan)
//       return res.status(403).json({ success: false, error: "not proper plan purchased" });
     
//    resuser=await spendTokensForTeamMember(req.user._id, amount, "smartgen");
// } else if (req.user.userType === "ORG" && req.user.role === "Owner") {
//   // If an Org Owner themself runs Smartgen, treat them like IND Pro/Enterprise
//   org = await Organization.findById(req.user.orgId);
  
//   if(!org.plan)
//       return res.status(403).json({ success: false, error: "not proper plan purchased" });


//  resuser= await spendTokensForOrgOwner(req.user._id, amount, "smartgen");



// } else {
//   return res.status(403).json({ success: false, error: "invalid_user_type" });
// }


//  // 🟡 ADDED: Enforce Free-plan Smartgen history cap (keeps only latest 5 for Free IND users)


//     const files = (req.files || []).map(f => ({
//       filename: f.originalname,
//       path: "/uploads/" + f.filename, // accessible if you serve /uploads statically
//       mimetype: f.mimetype,
//       size: f.size,
//     }));

//     const doc = await Smartgen.create({
//       userId: req.user._id,
//       orgId: req.user.orgId || null,
//       inputPrompt,
//       detailedPrompt,
//       attachments: files,
//       tokensUsed: amount,
//     });

//     return res.json({
//       success: true,
//       item: {
//         id: doc._id,
//         userId: doc.userId,
//         orgId: doc.orgId,
//         inputPrompt: doc.inputPrompt,
//         detailedPrompt: doc.detailedPrompt,
//         attachments: doc.attachments,
//         tokensUsed: doc.tokensUsed,
//         createdAt: doc.createdAt,
//       },
//       user: resuser.user,
//       org: resuser.org,
//     });
//   } catch (err) {
//     if (err?.code === "insufficient_quota") {
//       return res.status(402).json({ success: false, error: "insufficient_quota" });
//     }
//     console.error("POST /smartgen error:", err);
//     return res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // routes/smartgenRoutes.js
// router.put("/:id", requireAuth, upload.array("attachments", 5), async (req, res) => {
//   try {
//     const { inputPrompt, detailedPrompt, tokensUsed } = req.body ?? {};
//     const smartgenId = req.params.id;

//     // Check if Smartgen exists and belongs to the current user
//     const smartgen = await Smartgen.findOne({ _id: smartgenId, userId: req.user._id });
//     if (!smartgen) {
//       return res.status(404).json({ success: false, error: "smartgen_not_found_or_access_denied" });
//     }

//     // Validate the required fields
//     if (inputPrompt && detailedPrompt) {
//       smartgen.inputPrompt = inputPrompt;
//       smartgen.detailedPrompt = detailedPrompt;
//     }

//     const amount = Number(tokensUsed);
//     if (tokensUsed && (!Number.isFinite(amount) || amount <= 0)) {
//       return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
//     }
 
//     // If tokens were updated, we need to spend them and check daily quota
//     if (tokensUsed) {
//       await ensureMonthlyQuota(req.user);  // Ensure the daily quota is not exceeded
//       await spendMonthlyTokens(req.user, amount);  // Spend the tokens for this Smartgen
//       smartgen.tokensUsed = amount;  // Update the tokensUsed field
//     }

//     // Handle attachments
//     const files = (req.files || []).map(f => ({
//       filename: f.originalname,
//       path: "/uploads/" + f.filename, // Make it accessible if served statically
//       mimetype: f.mimetype,
//       size: f.size,
//     }));

//     if (files.length > 0) {
//       // Append the new files to the existing attachments, if any
//       smartgen.attachments = [...smartgen.attachments, ...files];
//     }

//     // Save the updated Smartgen document
//     await smartgen.save();

//     return res.json({
//       success: true,
//       item: {
//         id: smartgen._id,
//         userId: smartgen.userId,
//         orgId: smartgen.orgId,
//         inputPrompt: smartgen.inputPrompt,
//         detailedPrompt: smartgen.detailedPrompt,
//         attachments: smartgen.attachments,
//         tokensUsed: smartgen.tokensUsed,
//         createdAt: smartgen.createdAt,
//         updatedAt: smartgen.updatedAt,
//       },
//       dailyTokensRemaining: req.user.dailyTokensRemaining,
//     });
//   } catch (err) {
//     if (err?.code === "insufficient_quota") {
//       return res.status(402).json({ success: false, error: "insufficient_quota" });
//     }
//     console.error("PUT /smartgen error:", err);
//     return res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // GET /api/smartgen
// // Query params: page, limit, orgOnly
// router.get("/", requireAuth, async (req, res) => {
//   try {
//     const page  = Math.max(1, parseInt(req.query.page || "1", 10));
//     const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "20", 10)));
//     const orgOnly = String(req.query.orgOnly || "false") === "true";

//     const filter = { isDeleted: false };

//     if (orgOnly && req.user.orgId) {
//       // fetch all Smartgen items in the same org
//       filter.orgId = req.user.orgId;
//     } else {
//       // fetch only the user's own
//       filter.userId = req.user._id;
//     }

//     const [items, total] = await Promise.all([
//       Smartgen.find(filter)
//         .sort({ createdAt: -1 })
//         .skip((page - 1) * limit)
//         .limit(limit)
//         .lean(),
//       Smartgen.countDocuments(filter),
//     ]);

//     return res.json({
//       success: true,
//       page,
//       limit,
//       total,
//       items: items.map(x => ({
//         id: x._id,
//         userId: x.userId,
//         orgId: x.orgId,
//         inputPrompt: x.inputPrompt,
//         detailedPrompt: x.detailedPrompt,
//         attachmentUrl: x.attachmentUrl,
//         tokensUsed: x.tokensUsed,
//         createdAt: x.createdAt,
//         updatedAt: x.updatedAt,
//       })),
//     });
//   } catch (err) {
//     console.error("GET /smartgen error:", err);
//     return res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // GET /api/smartgen/:id
// router.get("/:id", requireAuth, async (req, res) => {
//   try {
//     const doc = await Smartgen.findById(req.params.id);
//     if (!doc || doc.isDeleted) {
//       return res.status(404).json({ success: false, error: "not_found" });
//     }

//     const isOwner = String(doc.userId) === String(req.user._id);
//     const sameOrg = doc.orgId && req.user.orgId && String(doc.orgId) === String(req.user.orgId);

//     if (!isOwner && !sameOrg) {
//       return res.status(403).json({ success: false, error: "forbidden" });
//     }

//     return res.json({
//       success: true,
//       item: {
//         id: doc._id,
//         userId: doc.userId,
//         orgId: doc.orgId,
//         inputPrompt: doc.inputPrompt,
//         detailedPrompt: doc.detailedPrompt,
//         attachmentUrl: doc.attachmentUrl,
//         tokensUsed: doc.tokensUsed,
//         createdAt: doc.createdAt,
//         updatedAt: doc.updatedAt,
//       },
//     });
//   } catch (err) {
//     console.error("GET /smartgen/:id error:", err);
//     return res.status(500).json({ success: false, error: "server_error" });
//   }
// });

//  // DELETE /api/smartgen/:id → delete one smartgen by ID
// router.delete("/:id", requireAuth, async (req, res) => {
//   try {
//     const { id } = req.params;

//     // Ensure the record belongs to the logged-in user
//     const deleted = await Smartgen.findOneAndDelete({
//       _id: id,
//       userId: req.user._id,
//     });

//     if (!deleted) {
//       return res
//         .status(404)
//         .json({ success: false, error: "smartgen_not_found" });
//     }

//     res.json({ success: true, message: "Smartgen deleted", deleted });
//   } catch (err) {
//     console.error("Delete Smartgen error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });

// // DELETE /api/smartgen/user/all → delete all smartgens for current user
// router.delete("/user/all", requireAuth, async (req, res) => {
//   try {
//     const result = await Smartgen.deleteMany({ userId: req.user._id });

//     res.json({
//       success: true,
//       message: `Deleted ${result.deletedCount} Smartgen records`,
//     });
//   } catch (err) {
//     console.error("Delete All Smartgens error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// module.exports = router;


// server/routes/smartgenRoutes.js
const express = require("express");
const mongoose = require("mongoose");
const Smartgen = require("../models/Smartgen");
const { requireAuth } = require("../utils/auth");
const { ensureMonthlyQuota, spendMonthlyTokens } = require("../utils/quota");
const multer = require("multer");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { tempUploadDir } = require("../utils/privateUploadDirs");
const { uploadFileToBlob, blobNameFor } = require("../utils/blobStorage");
const { PLANS } = require("../config/plans");
/* No spend functions here any more — this router records runs, it does not bill
   for them. assertCanSpend stays because GET /eligibility answers "could I
   generate right now?", and SPEND_ERRORS because the account-type and org
   checks below still speak that vocabulary. The deduction happens in
   index.js on POST /api/smartgen/stream. */
const { assertCanSpend, SPEND_ERRORS } = require("../service/spend");
const User = require("../models/User");
const Organization = require("../models/organization");

// Turns a spend error into the response the client can act on. Anything not in
// the table is a genuine bug, so it stays a 500 rather than being dressed up as
// a billing problem the user could "fix" by paying.
function spendErrorResponse(res, err) {
  const known = SPEND_ERRORS[err?.message];
  if (!known) return null;
  return res.status(known.status).json({
    success: false,
    error: err.message,
    message: known.message,
  });
}

// Enforce history cap for Free users
async function enforceSmartgenHistoryLimit(user) {
  const planKey = String(user?.plan || "free").toLowerCase();
  const plan = PLANS[planKey];
  if (!plan || !plan.historyEntries || plan.historyEntries === "unlimited") return;

  const cap = plan.historyEntries;
  const filter = { userId: user._id, orgId: user.orgId || null };
  const existingCount = await Smartgen.countDocuments(filter);

  if (existingCount >= cap) {
    const toDeleteCount = existingCount - cap + 1;
    const oldest = await Smartgen.find(filter)
      .sort({ createdAt: 1 })
      .limit(toDeleteCount)
      .select({ _id: 1 })
      .lean();

    const ids = oldest.map(d => d._id);
    if (ids.length) {
      await Smartgen.deleteMany({ _id: { $in: ids } });
    }
  }
}

/* Multer setup.
 *
 * These attachments used to be written straight into the ROOT of ../uploads —
 * the directory express.static serves with no auth — and recorded as
 * "/uploads/<name>". Two consequences: whatever a user attached to a prompt run
 * was readable by anyone who had or guessed the URL, and it was deleted at the
 * next deploy, because App Service does not keep the filesystem.
 *
 * They go to a PRIVATE Azure container now. Nothing in the app renders them, so
 * private costs nothing today and is the right default for a file whose
 * contents we know nothing about.
 *
 * Disk first, then streamed up: same reason as everywhere else here, so nothing
 * is held in memory. The scratch directory is outside /uploads. */
const SMARTGEN_ATTACHMENT_CONTAINER = "smartgen-attachments";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, tempUploadDir("smartgen"));
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + "-" + file.originalname);
  },
});
/* Bounded like every other upload: it had no limits at all, so any signed-in
   user could push files of any size into blob storage (a 30MB binary went
   through). 20MB each matches the document converter; 5 files matches the
   routes below. */
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 5 },
});

/**
 * Streams each of this request's attachments into the private container.
 *
 * Failures are per-file and non-fatal: the point of the request is the prompt
 * run, which has already cost the user tokens by the time this runs. Losing an
 * attachment is worth a log line; turning it into a 500 would mean charging
 * someone for a run and then telling them it failed.
 */
async function storeAttachments(files) {
  const stored = [];

  for (const f of files || []) {
    try {
      const { blobName, url } = await uploadFileToBlob(f.path, {
        container: SMARTGEN_ATTACHMENT_CONTAINER,
        blobName: blobNameFor(f.originalname || "attachment", { fallback: "attachment" }),
        originalName: f.originalname,
      });
      stored.push({
        filename: f.originalname,
        path: url,
        blobName,
        mimetype: f.mimetype,
        size: f.size,
      });
    } catch (err) {
      console.error("smartgen attachment upload failed:", f.originalname, err.message);
      // The temp copy is only unlinked by uploadFileToBlob on the paths it
      // reaches; if it threw before that, clear it here so the scratch
      // directory does not accumulate.
      fs.promises.unlink(f.path).catch(() => {});
    }
  }

  return stored;
}

/**
 * Can this user spend tokens right now?
 * GET /api/smartgen/eligibility
 *
 * Asked by the client before it sends anything to the LLM. The only quota gate
 * used to be inside POST / — which runs after the model has already answered
 * and the result is on screen, so a user with no plan saw finished output next
 * to an error, with nothing saved. Answering up front stops the run entirely.
 */
router.get("/eligibility", requireAuth, async (req, res) => {
  try {
    await assertCanSpend(req.user._id);
    return res.json({ success: true, allowed: true });
  } catch (err) {
    const known = SPEND_ERRORS[err?.message];
    if (known) {
      // 200 with allowed:false — "you have no plan" is a successful answer to
      // the question being asked, and keeps this off the client's error path.
      return res.json({
        success: true,
        allowed: false,
        error: err.message,
        message: known.message,
      });
    }
    console.error("GET /smartgen/eligibility error:", err);
    // Fail open: a broken pre-check must not lock out a paying user, and POST /
    // still enforces the real gate before anything is written.
    return res.json({ success: true, allowed: true });
  }
});

/**
 * POST /api/smartgen
 */
router.post("/", requireAuth, upload.array("attachments", 5), async (req, res) => {
  try {
    const { inputPrompt, detailedPrompt, tokensUsed } = req.body ?? {};
    if (!inputPrompt || !detailedPrompt) {
      return res.status(400).json({ success: false, error: "inputPrompt_and_detailedPrompt_required" });
    }
    /* This route RECORDS a run. It does not bill for one.
     *
     * Billing moved to POST /api/smartgen/stream, which is the request that
     * actually calls the model — see the quota-gate block there for the three
     * ways the old split went wrong. The short version: a run that never
     * reached this endpoint was free, the amount came from the browser
     * unverified, and it counted output tokens only.
     *
     * `tokensUsed` is still read, still required, and still stored, because
     * models/Smartgen.js requires it and the history UI displays it. It is now
     * a display figure attached to a record, not an instruction to deduct
     * anything — so a wrong value here costs nothing but a wrong label.
     *
     * Deliberately still accepted from older clients: a browser running cached
     * JS keeps sending it, and those requests must keep working. They no longer
     * double-bill, because this is the only place that used to charge and it
     * has stopped. */
    const amount = Number(tokensUsed);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
    }

    let updatedUser = null;
    let updatedOrg = null;

    /* The account-type branch stays. It is no longer choosing a spend function,
     * but it still decides whether this account may record a run at all, and it
     * still assembles the fresh user/org the client reads its remaining quota
     * from — which by now reflects the deduction the stream route made. */
    if (req.user.userType === "IND") {
      await enforceSmartgenHistoryLimit(req.user);
      updatedUser = await User.findById(req.user._id);
      req.user = updatedUser; // Update req.user

    } else if (req.user.userType === "TM") {
      updatedOrg = await Organization.findById(req.user.orgId);
      // `updatedOrg` may be null for a member whose org was deleted — reading
      // .plan off it used to throw and surface as a 500.
      if (!updatedOrg) throw new Error("org_not_found");
      if (!updatedOrg.plan) throw new Error("org_subscription_inactive");
      updatedUser = await User.findById(req.user._id);
      req.user = updatedUser;

    } else if (req.user.userType === "ORG" && req.user.role === "Owner") {
      updatedOrg = await Organization.findById(req.user.orgId);
      if (!updatedOrg) throw new Error("org_not_found");
      if (!updatedOrg.plan) throw new Error("org_subscription_inactive");
      updatedUser = await User.findById(req.user._id);
      req.user = updatedUser;

    } else {
      return res.status(403).json({
        success: false,
        error: "invalid_user_type",
        message: SPEND_ERRORS.invalid_user_type.message,
      });
    }

    const files = await storeAttachments(req.files);

    const doc = await Smartgen.create({
      userId: req.user._id,
      orgId: req.user.orgId || null,
      inputPrompt,
      detailedPrompt,
      attachments: files,
      tokensUsed: amount,
    });

    return res.json({
      success: true,
      item: {
        id: doc._id,
        userId: doc.userId,
        orgId: doc.orgId,
        inputPrompt: doc.inputPrompt,
        detailedPrompt: doc.detailedPrompt,
        attachments: doc.attachments,
        tokensUsed: doc.tokensUsed,
        createdAt: doc.createdAt,
      },
      user: updatedUser,   // FRESH USER
      org: updatedOrg,     // FRESH ORG
    });
  } catch (err) {
    if (err?.code === "insufficient_quota") {
      return res.status(402).json({
        success: false,
        error: "insufficient_quota",
        message: SPEND_ERRORS.token_quota_exceeded.message,
      });
    }
    // Quota, subscription and account-type failures thrown by service/spend.js
    // each carry their own status and sentence — the client showed the bare code
    // before, so "org_subscription_inactive" reached the user as-is.
    if (spendErrorResponse(res, err)) return;

    console.error("POST /smartgen error:", err);
    return res.status(500).json({
      success: false,
      error: "server_error",
      message: "Something went wrong on our end. Please try again.",
    });
  }
});

// PUT /:id
router.put("/:id", requireAuth, upload.array("attachments", 5), async (req, res) => {
  try {
    const { inputPrompt, detailedPrompt, tokensUsed } = req.body ?? {};
    const smartgenId = req.params.id;

    if (!mongoose.isValidObjectId(smartgenId)) {
      return res.status(404).json({ success: false, error: "smartgen_not_found_or_access_denied" });
    }

    const smartgen = await Smartgen.findOne({ _id: smartgenId, userId: req.user._id });
    if (!smartgen) {
      return res.status(404).json({ success: false, error: "smartgen_not_found_or_access_denied" });
    }

    if (inputPrompt && detailedPrompt) {
      smartgen.inputPrompt = inputPrompt;
      smartgen.detailedPrompt = detailedPrompt;
    }

    const amount = Number(tokensUsed);
    if (tokensUsed && (!Number.isFinite(amount) || amount <= 0)) {
      return res.status(400).json({ success: false, error: "tokensUsed_required_positive_number" });
    }

    if (tokensUsed) {
      await ensureMonthlyQuota(req.user);
      await spendMonthlyTokens(req.user, amount);
      smartgen.tokensUsed = amount;
    }

    const files = await storeAttachments(req.files);

    if (files.length > 0) {
      smartgen.attachments = [...smartgen.attachments, ...files];
    }

    await smartgen.save();

    return res.json({
      success: true,
      item: {
        id: smartgen._id,
        userId: smartgen.userId,
        orgId: smartgen.orgId,
        inputPrompt: smartgen.inputPrompt,
        detailedPrompt: smartgen.detailedPrompt,
        attachments: smartgen.attachments,
        tokensUsed: smartgen.tokensUsed,
        createdAt: smartgen.createdAt,
        updatedAt: smartgen.updatedAt,
      },
      dailyTokensRemaining: req.user.dailyTokensRemaining,
    });
  } catch (err) {
    if (err?.code === "insufficient_quota") {
      return res.status(402).json({ success: false, error: "insufficient_quota" });
    }
    console.error("PUT /smartgen error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /
router.get("/", requireAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "20", 10)));
    const orgOnly = String(req.query.orgOnly || "false") === "true";

    const filter = { isDeleted: false };

    if (orgOnly && req.user.orgId) {
      filter.orgId = req.user.orgId;
    } else {
      filter.userId = req.user._id;
    }

    const [items, total] = await Promise.all([
      Smartgen.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Smartgen.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      page,
      limit,
      total,
      items: items.map(x => ({
        id: x._id,
        userId: x.userId,
        orgId: x.orgId,
        inputPrompt: x.inputPrompt,
        detailedPrompt: x.detailedPrompt,
        attachmentUrl: x.attachmentUrl,
        tokensUsed: x.tokensUsed,
        createdAt: x.createdAt,
        updatedAt: x.updatedAt,
      })),
    });
  } catch (err) {
    console.error("GET /smartgen error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /:id
router.get("/:id", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, error: "not_found" });
    }

    const doc = await Smartgen.findById(req.params.id);
    if (!doc || doc.isDeleted) {
      return res.status(404).json({ success: false, error: "not_found" });
    }

    const isOwner = String(doc.userId) === String(req.user._id);
    const sameOrg = doc.orgId && req.user.orgId && String(doc.orgId) === String(req.user.orgId);

    if (!isOwner && !sameOrg) {
      return res.status(403).json({ success: false, error: "forbidden" });
    }

    return res.json({
      success: true,
      item: {
        id: doc._id,
        userId: doc.userId,
        orgId: doc.orgId,
        inputPrompt: doc.inputPrompt,
        detailedPrompt: doc.detailedPrompt,
        attachmentUrl: doc.attachmentUrl,
        tokensUsed: doc.tokensUsed,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (err) {
    console.error("GET /smartgen/:id error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// DELETE /:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, error: "smartgen_not_found" });
    }

    const deleted = await Smartgen.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!deleted) {
      return res.status(404).json({ success: false, error: "smartgen_not_found" });
    }

    res.json({ success: true, message: "Smartgen deleted", deleted });
  } catch (err) {
    console.error("Delete Smartgen error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// DELETE /user/all
router.delete("/user/all", requireAuth, async (req, res) => {
  try {
    const result = await Smartgen.deleteMany({ userId: req.user._id });
    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} Smartgen records`,
    });
  } catch (err) {
    console.error("Delete All Smartgens error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports = router;