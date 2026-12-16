// utils/ageGate.js
//
// The one rule that decides whether an account is old enough to transact, and
// the only place that decides it. Modelled on superCreatorGate.js for the same
// reason that file gives: two routers asking the same question in two copies
// drift the moment one is edited.
//
// ── What the rule is ────────────────────────────────────────────────────────
//
//   under 13   refused outright
//   13 to 17   allowed only on an account owned by a parent or legal guardian,
//              who is the account holder and the party to every contract
//   18 and up  ordinary account
//
// It is written out for users in PrivacyPolicyPage section 3 and TermsPage
// section 2. Those two and this file are one position stated three times; none
// of them may be changed alone.
//
// ── Where it is asked ───────────────────────────────────────────────────────
//
// Not at signup. Browsing and the free AI tools create no contract, so asking
// a date of birth to read a page buys nothing and costs every signup. The
// question is asked at the first point where money could follow — activating a
// Super Creator profile, or listing a product — and nowhere else.
//
// ── Why an un-asked account is not a refused account ────────────────────────
//
// Hundreds of accounts predate this file. Every one has dob === null, and
// treating null as "too young" would lock all of them out of their own
// listings. null means NOT ASKED YET: the gate answers `age_not_declared`,
// the client collects a date of birth, and the account carries on. Nothing
// that already works stops working.

const User = require("../models/User");

/* ── Rollout switch for the identity check ───────────────────────────────────
 *
 * The call sites say permanently whether they sit in front of money
 * (`requireIdVerification: true`); this says whether the check is live yet.
 * Splitting it that way means turning identity verification on is an
 * environment change, not a code change, and turning it off again in a hurry
 * does not mean reverting a commit across four files.
 *
 * It defaults to OFF and must stay that way until Tokun's identity
 * verification actually exists. With no provider wired up, every account has
 * idVerification.status === "NONE" and no way to change it — so switching this
 * on early does not gate selling, it ends selling.
 *
 * Flip to "true" in the environment on the day the provider goes live. */
const ID_VERIFICATION_ENABLED =
  String(process.env.AGE_ID_VERIFICATION_REQUIRED || "").trim().toLowerCase() === "true";

/* Each refusal in words a client can show as-is, so the wording lives in one
   place rather than in every screen that can trip the gate. */
const AGE_GATE_MESSAGES = {
  age_not_declared:
    "Tell us your date of birth to continue. Selling on Tokun means entering into contracts, so we have to know you are old enough to.",
  under_13:
    "Tokun cannot be used by anyone under 13.",
  guardian_declaration_required:
    "This account has to be owned and managed by your parent or legal guardian. Ask them to complete the guardian declaration.",
  identity_not_verified:
    "Verify your identity to continue.",
  account_restricted:
    "The identity document on this account belongs to someone under 18. The account must be owned by a parent or legal guardian — ask them to verify it with their own document.",
  account_blocked:
    "This account is closed.",
};

/**
 * Whole years old on a given day.
 *
 * Done in UTC on both sides. Mixing a UTC-stored dob with a local "today" puts
 * the answer out by a day for anyone east or west of the server, which only
 * ever matters on the two days that decide this whole file: a 13th and an 18th
 * birthday.
 */
function ageOn(dob, on = new Date()) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;

  let age = on.getUTCFullYear() - d.getUTCFullYear();
  const monthDiff = on.getUTCMonth() - d.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && on.getUTCDate() < d.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/** "UNDER_13" | "MINOR" (13-17) | "ADULT" (18+), or null if the date is unusable. */
function classifyDob(dob) {
  const age = ageOn(dob);
  if (age === null || age < 0 || age > 120) return null;
  if (age < 13) return "UNDER_13";
  if (age < 18) return "MINOR";
  return "ADULT";
}

/**
 * May this account take an action that could lead to a contract?
 *
 * @param {string|object} userId
 * @param {{requireIdVerification?: boolean}} [opts]
 *        requireIdVerification marks a caller as sitting in front of real money
 *        rather than in front of onboarding. It is a statement about the call
 *        site and does not change: whether the check actually runs is
 *        ID_VERIFICATION_ENABLED's job, so these two can be reasoned about
 *        separately — "should this be gated" and "is gating live yet".
 *
 * @returns {Promise<{ok: true, state: string|null} |
 *                   {ok: false, status: number, error: string, message: string, state: string|null}>}
 *
 * Never throws for a "not allowed" answer. Callers turn this straight into a
 * response, and an exception there would be indistinguishable from a real
 * fault — the same contract assertSuperCreatorActive keeps.
 */
async function assertAgeAllowed(userId, opts = {}) {
  const { requireIdVerification = false } = opts;

  const user = await User.findById(userId)
    .select("dob accountState idVerification.status")
    .lean();

  if (!user) {
    return {
      ok: false,
      status: 404,
      error: "user_not_found",
      message: "Account not found.",
      state: null,
    };
  }

  const state = user.accountState || null;

  /* Terminal states first: nothing below can rescue them, and an account that
     is closed should not be told to go and enter a date of birth. */
  if (state === "BLOCKED") {
    return refuse(403, "account_blocked", state);
  }
  if (state === "RESTRICTED") {
    return refuse(403, "account_restricted", state);
  }

  /* Never asked. Not a refusal in any moral sense — the client's job here is to
     collect a date of birth and call applyDeclaredDob, not to show an error. */
  if (!user.dob) {
    return refuse(428, "age_not_declared", state);
  }

  const band = classifyDob(user.dob);

  /* An unusable stored date (a bad import, a hand-edited record) is treated as
     "ask again" rather than letting it through: the alternative is a document
     nobody can explain sitting on the permissive side of an age rule. */
  if (band === null) {
    return refuse(428, "age_not_declared", state);
  }

  if (band === "UNDER_13") {
    return refuse(403, "under_13", state);
  }

  /* 13 to 17 is allowed, but only once an adult has taken the account on. The
     declaration is what makes them the account holder; without it there is a
     minor holding an account in their own name, which is the thing the rule
     exists to prevent. */
  if (band === "MINOR" && state !== "GUARDIAN_MANAGED") {
    return refuse(428, "guardian_declaration_required", state);
  }

  if (
    requireIdVerification &&
    ID_VERIFICATION_ENABLED &&
    user.idVerification?.status !== "VERIFIED"
  ) {
    return refuse(428, "identity_not_verified", state);
  }

  return { ok: true, state };
}

function refuse(status, error, state) {
  return {
    ok: false,
    status,
    error,
    message: AGE_GATE_MESSAGES[error],
    state,
  };
}

/**
 * Record the date of birth the account holder gave, and say what has to happen
 * next.
 *
 * Writing the declaration and deciding its consequence are one step on purpose:
 * a caller that could store a date of birth without running it past the bands
 * is a caller that can leave a 12-year-old with an ordinary account.
 *
 * @returns {Promise<{ok: boolean, state: string, next: string, error?: string, message?: string}>}
 *          next is "blocked" | "guardian_declaration" | "done"
 */
async function applyDeclaredDob(userId, dob) {
  const band = classifyDob(dob);

  if (band === null) {
    return {
      ok: false,
      status: 400,
      error: "invalid_dob",
      message: "Enter a valid date of birth.",
      state: null,
      next: "none",
    };
  }

  /* Under 13 is the one answer that ends the account rather than routing it
     somewhere. The data held is not deleted here — PrivacyPolicy section 3
     promises deletion, and deletion is a reviewed operation with financial
     records to preserve, not something a declaration form does on its own.
     Closing the account is what stops further collection; removal follows
     through the documented process. */
  if (band === "UNDER_13") {
    await User.updateOne(
      { _id: userId },
      { $set: { dob, ageDeclaredAt: new Date(), accountState: "BLOCKED" } }
    );
    return {
      ok: false,
      status: 403,
      error: "under_13",
      message: AGE_GATE_MESSAGES.under_13,
      state: "BLOCKED",
      next: "blocked",
    };
  }

  if (band === "MINOR") {
    /* No accountState yet — GUARDIAN_MANAGED is earned by the guardian
       declaration, not by admitting to being 15. Until that arrives the account
       has a date of birth and no standing to transact, which is exactly what
       assertAgeAllowed will tell the next caller. */
    await User.updateOne(
      { _id: userId },
      { $set: { dob, ageDeclaredAt: new Date() } }
    );
    return {
      ok: true,
      state: null,
      next: "guardian_declaration",
    };
  }

  await User.updateOne(
    { _id: userId },
    { $set: { dob, ageDeclaredAt: new Date(), accountState: "ADULT" } }
  );
  return { ok: true, state: "ADULT", next: "done" };
}

/**
 * The adult takes the account on.
 *
 * Only reachable from a declared 13-17 date of birth. Refusing it otherwise is
 * not pedantry: GUARDIAN_MANAGED turns off profiling and video calls and puts a
 * disclosure on every listing, so an account that drifts into it by accident is
 * a seller quietly carrying a label about a minor who does not exist.
 *
 * @param {{guardianName: string, relationship: string,
 *          disclosureAck: boolean, photoAck: boolean, taxAck: boolean}} payload
 */
async function applyGuardianDeclaration(userId, payload = {}) {
  const { guardianName, relationship, disclosureAck, photoAck, taxAck } = payload;

  const user = await User.findById(userId).select("dob accountState").lean();
  if (!user) {
    return { ok: false, status: 404, error: "user_not_found", message: "Account not found." };
  }
  if (user.accountState === "BLOCKED") {
    return { ok: false, status: 403, error: "account_blocked", message: AGE_GATE_MESSAGES.account_blocked };
  }

  if (classifyDob(user.dob) !== "MINOR") {
    return {
      ok: false,
      status: 400,
      error: "guardian_declaration_not_applicable",
      message: "A guardian declaration only applies to an account whose work is produced by someone aged 13 to 17.",
    };
  }

  if (!String(guardianName || "").trim()) {
    return { ok: false, status: 400, error: "guardian_name_required", message: "Enter the guardian's full name." };
  }
  if (!["parent", "legal_guardian"].includes(relationship)) {
    return { ok: false, status: 400, error: "relationship_required", message: "Say whether you are the parent or the legal guardian." };
  }

  /* All three acknowledgements, not two. Each one is a rule the listing and
     profile screens enforce later, and accepting a declaration with one missing
     means enforcing something the account holder never agreed to. */
  if (!disclosureAck || !photoAck || !taxAck) {
    return {
      ok: false,
      status: 400,
      error: "acknowledgements_required",
      message: "Please confirm all three statements to continue.",
    };
  }

  await User.updateOne(
    { _id: userId },
    {
      $set: {
        accountState: "GUARDIAN_MANAGED",
        "guardian.declared": true,
        "guardian.guardianName": String(guardianName).trim(),
        "guardian.relationship": relationship,
        "guardian.disclosureAck": true,
        "guardian.photoAck": true,
        "guardian.taxAck": true,
        "guardian.declaredAt": new Date(),
      },
    }
  );

  return { ok: true, state: "GUARDIAN_MANAGED" };
}

/**
 * Apply an identity check's answer to the age rule.
 *
 * Kept separate from whoever calls the identity provider on purpose. Tokun's
 * identity verification is its own feature with its own provider, and the payout
 * KYC Razorpay runs in routes/bankAccounts.js is a different thing again. This
 * function cares about one field out of whatever comes back — the date of birth
 * on the document — and has no opinion about the rest.
 *
 * @param {{provider: string, referenceId: string, documentType: string,
 *          verifiedName: string, verifiedDob: Date|string}} result
 */
async function applyIdVerificationResult(userId, result = {}) {
  const { provider, referenceId, documentType, verifiedName, verifiedDob } = result;

  const band = classifyDob(verifiedDob);

  /* A document with no usable date of birth cannot answer the question this
     gate exists to ask, so it is not accepted as verification. Rejecting it is
     safer than recording a VERIFIED with nothing behind it. */
  if (band === null) {
    await User.updateOne(
      { _id: userId },
      {
        $set: {
          "idVerification.status": "REJECTED",
          "idVerification.provider": provider || null,
          "idVerification.referenceId": referenceId || null,
          "idVerification.documentType": documentType || null,
          "idVerification.rejectReason": "no_date_of_birth",
        },
      }
    );
    return {
      ok: false,
      status: 400,
      error: "document_without_dob",
      message: "That document did not carry a date of birth. Try a different one.",
    };
  }

  const base = {
    "idVerification.provider": provider || null,
    "idVerification.referenceId": referenceId || null,
    "idVerification.documentType": documentType || null,
    "idVerification.verifiedName": verifiedName || null,
    "idVerification.verifiedDob": new Date(verifiedDob),
    "idVerification.verifiedAt": new Date(),
    "idVerification.rejectReason": null,
  };

  if (band === "UNDER_13") {
    await User.updateOne(
      { _id: userId },
      { $set: { ...base, "idVerification.status": "REJECTED", accountState: "BLOCKED" } }
    );
    return { ok: false, status: 403, error: "under_13", message: AGE_GATE_MESSAGES.under_13, state: "BLOCKED" };
  }

  /* A 13-17 document means the person holding this account is the minor, not a
     guardian — whatever the account previously claimed. It freezes rather than
     closes: the way out is a guardian verifying with their own document, and
     closing it would throw away a legitimate account along with the mistake. */
  if (band === "MINOR") {
    await User.updateOne(
      { _id: userId },
      { $set: { ...base, "idVerification.status": "REJECTED", accountState: "RESTRICTED" } }
    );
    return {
      ok: false,
      status: 403,
      error: "account_restricted",
      message: AGE_GATE_MESSAGES.account_restricted,
      state: "RESTRICTED",
    };
  }

  /* 18+. A GUARDIAN_MANAGED account keeps that state — the adult verifying is
     the point of it, and overwriting it with ADULT would silently strip the
     disclosure off a minor's listings. */
  const user = await User.findById(userId).select("accountState dob").lean();
  const nextState = user?.accountState === "GUARDIAN_MANAGED" ? "GUARDIAN_MANAGED" : "ADULT";

  await User.updateOne(
    { _id: userId },
    { $set: { ...base, "idVerification.status": "VERIFIED", accountState: nextState } }
  );

  /* Worth an admin's attention rather than a refusal: the document is valid and
     the holder is an adult, so there is nothing to stop. But someone who
     declared a date of birth years away from the one on their own ID did not
     mistype it. */
  const declaredBand = classifyDob(user?.dob);
  const declarationConflict =
    Boolean(user?.dob) && declaredBand !== null && declaredBand !== "ADULT";

  return { ok: true, state: nextState, declarationConflict };
}

module.exports = {
  assertAgeAllowed,
  ID_VERIFICATION_ENABLED,
  applyDeclaredDob,
  applyGuardianDeclaration,
  applyIdVerificationResult,
  classifyDob,
  ageOn,
  AGE_GATE_MESSAGES,
};
