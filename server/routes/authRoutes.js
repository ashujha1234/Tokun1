// routes/authRoutes.js
const express = require("express");
const { publicUser } = require("../utils/publicUser");
const dns = require("dns").promises;
const { siteUrl } = require("../utils/siteUrl");
const crypto = require("crypto");
const {rateLimit , ipKeyGenerator }= require("express-rate-limit");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { sendEmail } = require("../utils/SendEmail"); // ← make sure filename & path match exactly
const { attachReferral } = require("../services/referral.service");
const Organization = require("../models/organization");
const { requireAuth } = require("../utils/auth");
const {
  signUserToken,
  USER_TOKEN_TTL,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
} = require("../utils/authTokens");
const { ensureMonthlyQuota } = require("../utils/quota");
const { buildOtpEmailHtml } = require("../utils/otpemailtemplate");
/* The OTP template renders its footer glyphs as cid: references, so the
   message has to carry them — see services/emailSocialIcons.js. */
const { socialAttachments } = require("../services/emailSocialIcons"); // adjust path
const {applyUserPlan} = require("../service/billing");
const { logActivity } = require("../utils/activityLogger");
const passport = require("passport");
const path = require("path");

const router = express.Router();

/* ----------------------- Shared helpers ----------------------- */
// const otpLimiter = rateLimit({
//   windowMs: 10 * 60 * 1000,
//   max: 5,
//   standardHeaders: true,
//   legacyHeaders: false,
//   keyGenerator: (req) => `${req.ip}:${(req.body.email || "").toLowerCase().trim()}`,
//   message: { success: false, error: "too_many_requests" },
// });



const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  /* `req.ip` — ipKeyGenerator takes an IP string, and handed the request object
     it returns that object, which this template turned into "[object Object]".
     The IP half of the key was a constant, so this was keyed on email alone and
     anyone could burn a stranger's OTP allowance from anywhere. */
  keyGenerator: (req) => {
    return `${ipKeyGenerator(req.ip)}:${(req.body.email || "").toLowerCase().trim()}`;
  },
  /* A code, not a sentence, is what the rest of this file returns — but this one
     reaches a person mid-signup, so it needs to say what to do. */
  message: {
    success: false,
    error: "too_many_requests",
    message: "Too many codes requested. Please wait 10 minutes and try again.",
  },
});
/* The guess limiter, separate from otpLimiter above.
 *
 * otpLimiter caps how many codes can be REQUESTED. Nothing capped how many
 * could be GUESSED except User.otpAttempts, and that counter is reset by
 * /login/initiate — so the ceiling was 5 requests x 5 guesses = 25 tries per
 * 10 minutes per IP+email, against a code with 9,000 possibilities. Roughly a
 * 0.3% chance per window, which compounds: an attacker willing to spend a day,
 * or to spread across IPs, gets there.
 *
 * This one cannot be cleared by the caller, so it is the actual bound. Keyed on
 * IP+email like otpLimiter, and deliberately more generous than the 5-attempt
 * counter (a real person mistyping is stopped by that first, with a clearer
 * error) — this exists to stop the machine, not the human.
 *
 * The durable fix is a 6-digit code: 9,000 -> 900,000 possibilities makes the
 * arithmetic uninteresting. That changes gen4DigitOtp, the email template and
 * the frontend input, so it is left as a product decision rather than folded in
 * here.
 */
const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => {
    return `${ipKeyGenerator(req.ip)}:${(req.body.email || "").toLowerCase().trim()}`;
  },
  message: {
    success: false,
    error: "too_many_requests",
    message: "Too many attempts. Please wait 10 minutes and try again.",
  },
});

function gen4DigitOtp() {
  // crypto, not Math.random: the latter's output is predictable from earlier draws.
  return String(crypto.randomInt(1000, 10000)); // 1000..9999
}

/* Spend one guess, atomically, BEFORE the code is compared.

   The old read-modify-save let parallel wrong guesses all read the same stale
   otpAttempts and lockedUntil, so a burst of a few thousand concurrent requests
   never tripped the 5-attempt lock and could cover all 9,000 codes. Here the
   increment is conditional on the count still being under the limit and no
   lock being in force, so at most OTP_MAX_ATTEMPTS guesses are ever evaluated
   per code no matter how many arrive at once. Null means "no guess left". */
const OTP_MAX_ATTEMPTS = 5;
async function claimOtpAttempt(user) {
  const now = new Date();
  return User.findOneAndUpdate(
    {
      _id: user._id,
      otpHash: user.otpHash,
      otpAttempts: { $lt: OTP_MAX_ATTEMPTS },
      $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
    },
    { $inc: { otpAttempts: 1 } },
    { new: true, projection: { otpAttempts: 1 } }
  );
}

/* After a wrong guess: lock once the claimed attempt was the last one. */
async function recordWrongOtp(user, claimed) {
  if ((claimed?.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
    await User.updateOne(
      { _id: user._id },
      { $set: { lockedUntil: new Date(Date.now() + 10 * 60 * 1000) } }
    );
  }
}
function hashOTP(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

// Basic RFC-ish email format check — rejects obviously-fake input (missing
// "@", missing domain/dot, spaces) before we ever attempt to send an OTP.
const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function isValidEmailFormat(email) {
  return typeof email === "string" && EMAIL_FORMAT_REGEX.test(email.trim());
}

// Common one-letter-off misspellings of major providers. These domains often
// exist (typo-squatters run catch-all mail servers on them), so an MX lookup
// alone won't catch them — only a direct name match will.
const COMMON_TYPO_DOMAINS = {
  "gmai.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmailc.om": "gmail.com",
  "gnail.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahho.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "outllook.com": "outlook.com",
  "hotmial.com": "hotmail.com",
  "hotmil.com": "hotmail.com",
  "iclod.com": "icloud.com",
  "icoud.com": "icloud.com",
};

// DNS lookups can occasionally hang — never let a single check block the
// request past a few seconds.
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("dns_timeout")), ms)),
  ]);
}

// TEMPORARY test bypass — remove this block once testing with these
// addresses is done. They'd otherwise be rejected by COMMON_TYPO_DOMAINS.
const TEMP_ALLOWED_TEST_EMAILS = new Set([
  "rasu@gmai.com",
]);

/**
 * Full pre-send check: format -> known-typo-domain -> real MX records.
 * Returns { ok: true } or { ok: false, error, suggestion? }.
 */
async function checkEmailDeliverable(email) {
  if (!isValidEmailFormat(email)) {
    return { ok: false, error: "invalid_email_format" };
  }

  const normalized = email.trim().toLowerCase();
  if (TEMP_ALLOWED_TEST_EMAILS.has(normalized)) {
    return { ok: true };
  }

  const domain = normalized.split("@")[1];

  if (COMMON_TYPO_DOMAINS[domain]) {
    return { ok: false, error: "likely_typo_domain", suggestion: COMMON_TYPO_DOMAINS[domain] };
  }

  try {
    const records = await withTimeout(dns.resolveMx(domain), 4000);
    if (!records || records.length === 0) {
      return { ok: false, error: "domain_has_no_mail_server" };
    }
  } catch {
    return { ok: false, error: "domain_has_no_mail_server" };
  }

  return { ok: true };
}

/* ----------------------- SIGNUP (OTP -> verify) ----------------------- */
//comment on 11/09/2025
/*
router.post("/signup/initiate", otpLimiter, async (req, res) => {
  try {
    const { name, email,userType='IND' ,orgName } = req.body; // <— added
    if (!name || !email) {
      return res.status(400).json({ success: false, error: "name_and_email_required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const otp = gen4DigitOtp();
    const otpHash = hashOTP(otp);
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // upsert user first
    let user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: {
          name,
          isVerified: false,
          otpHash,
          otpExpiresAt,
          otpAttempts: 0,
          lockedUntil: null,
        },
      },
      { new: true, upsert: true }
    );
    //console.log(user)
const day = new Date().getDate();
  user.registrationDay = day;
    if (userType === "ORG" && orgName && !user.orgId) {
  
  const org = await Organization.create({ name: orgName.trim(), ownerId: user._id });

  user.userType = "ORG";
  user.role = "Owner";
  user.orgId = org._id;
  user.plan=null;
  await user.save();
} else {
  // IND path
  user.userType = "IND";
  user.role = "Self";  // <— previously "TM"; change to SELF (or set to null)
  user.orgId = null;


  await user.save();
}


await sendEmail({
  to: normalizedEmail,
  subject: "Your Tokun.World login code",
  //text: `Hi ${user.name ? user.name.split(" ")[0] : "there"}, your login code is ${otp}. It expires in 5 minutes.`,
  html: buildOtpEmailHtml({
    name: user.name,
    otp,                       // e.g., "4821" or "935612"
    siteUrl: siteUrl(),
  }),
    attachments: socialAttachments(),
});


   await sendEmail({
      to: normalizedEmail,
      subject: "Your verification code",
      text: `Your verification code is ${otp}. It expires in 5 minutes.`,
      html: `
        <div style="font-family:Inter,system-ui,Arial,sans-serif;color:#111">
          <p>Hi ${name ? String(name).split(" ")[0] : "there"},</p>
          <p>Your verification code is:</p>
          <p style="font-size:24px;font-weight:700;letter-spacing:2px">${otp}</p>
          <p>This code expires in <strong>5 minutes</strong>.</p>
        </div>
      `,
    });

    

    return res.json({ success: true, message: "otp_sent_if_email_is_valid" });
  } catch (err) {
    console.error("signup/initiate", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});
*/






router.post("/signup/initiate", otpLimiter, async (req, res) => {
  try {
    const { email, userType = "IND", orgName } = req.body || {};
    let { name } = req.body || {};

    if (!email) {
      return res.status(400).json({ success: false, error: "email_required" });
    }

    /* A name is needed to CREATE an account. It is not needed to re-send a code
       to one that already exists, and insisting on it broke "Resend code": that
       button re-runs this endpoint with just the email, so every resend came
       back 400 name_and_email_required.

       So the stored name is reused when the caller doesn't send one. Scoped to
       accounts that have not verified yet, which is the only state a resend can
       happen in — this must never let someone re-trigger an OTP for a live
       account by knowing nothing but the address. */
    if (!name) {
      const existing = await User.findOne({
        email: String(email).toLowerCase().trim(),
        isVerified: false,
      })
        .select("name")
        .lean();

      if (!existing?.name) {
        return res.status(400).json({ success: false, error: "name_and_email_required" });
      }
      name = existing.name;
    }
    const emailCheck = await checkEmailDeliverable(email);
    if (!emailCheck.ok) {
      return res.status(400).json(emailCheck.error === "likely_typo_domain"
        ? { success: false, error: emailCheck.error, suggestion: emailCheck.suggestion }
        : { success: false, error: emailCheck.error });
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    if (userType === "ORG" && !String(orgName || "").trim()) {
      const pendingOrg = await User.findOne({ email: normalizedEmail, isVerified: false })
        .select("orgId")
        .lean();
      // A resend for an org already created at the first initiate needs no name.
      if (!pendingOrg?.orgId) {
        return res.status(400).json({ success: false, error: "org_name_required" });
      }
    }

    const existing = await User.findOne({ email: normalizedEmail })
      .select("isVerified lockedUntil orgId userType")
      .lean();

    /* Signup never touches an account that is already live. This used to upsert
       any email with isVerified:false and the new name, then reset userType,
       role and orgId — so anyone who knew an address could rename an account,
       mark it unverified and cut an org owner off from their organization,
       without logging in. A verified account is told to log in instead. */
    if (existing?.isVerified) {
      /* Told by email, not in the response: answering "account exists" here
         would let anyone check whether an address is registered. The owner
         gets a note to log in instead; the caller sees the usual reply. */
      sendEmail({
        to: normalizedEmail,
        subject: "You already have a Tokun account",
        html: `<p>Someone tried to sign up for Tokun with this email address, but you already have an account.</p><p><a href="${siteUrl()}/login">Log in to Tokun</a> instead. If this wasn't you, you can ignore this email — nothing has changed on your account.</p>`,
        text: `Someone tried to sign up for Tokun with this email, but you already have an account. Log in at ${siteUrl()}/login instead. If this wasn't you, ignore this email.`,
      }).catch((e) => console.error("signup/initiate existing-account notice failed:", e?.message));
      return res.json({ success: true, message: "otp_sent_if_email_is_valid" });
    }

    /* Same rule as /login/initiate: an active lockout is not cleared by asking
       for a new code. The $set below zeroes otpAttempts and lockedUntil, so
       without this check the five-guess lock could be reset at will by whoever
       tripped it. */
    if (existing?.lockedUntil && new Date(existing.lockedUntil) > new Date()) {
      return res.status(429).json({
        success: false,
        error: "temporarily_locked",
        message: "Too many incorrect codes. Please wait a few minutes before requesting a new one.",
      });
    }

    const otp = gen4DigitOtp();
    const otpHash = hashOTP(otp);
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Only unverified (or new) accounts reach this point.
    let user = await User.findOneAndUpdate(
      { email: normalizedEmail, isVerified: { $ne: true } },
      {
        $set: {
          name,
          isVerified: false,
          otpHash,
          otpExpiresAt,
          otpAttempts: 0,
          lockedUntil: null,
        },
      },
      { new: true, upsert: true }
    );

    // optional debug tracking
    user.registrationDay = new Date().getDate();

    if (user.orgId) {
      /* Resend for an organization signup. The org was created on the first
         initiate; falling through to the IND branch below (as it used to, since
         orgId was already set) turned the owner into an individual account on
         the free plan and orphaned the organization. */
    } else if (userType === "ORG") {
      const org = await Organization.create({
        name: String(orgName).trim(),
        ownerId: user._id,
        plan: null,
        billingCycle: null,
        currentPeriodEnd: null,
        orgPoolCap: 0,
        orgPoolUsed: 0,
        orgExtraTokensRemaining: 0,
        totalAssignedCap: 0,
        teamMembersLimit: 0,
        teamMembersLimitRemaining: 0,
        members: [],
        subscriptionStatus: null,
        billingAnchor: new Date(),
        graceDays: 7,
        lastInvoiceDueAt: null,
      });

      user.userType = "ORG";
      user.role = "Owner";
      user.orgId = org._id;
      await org.save();
      await user.save();
    } else if (user.userType !== "TM") {
      user.userType = "IND";
      user.role = null;
      user.orgId = null;
      await user.save();
    }

    await sendEmail({
      to: normalizedEmail,
      subject: "Your Tokun.World login code",
      html: buildOtpEmailHtml({
        name: user.name,
        otp,
        siteUrl: siteUrl(),
      }),
    attachments: socialAttachments(),
    });




// // ✅ USE REPLACE KARO:
// try {
//   await sendEmail({
//     to: normalizedEmail,
//     subject: "Your Tokun.World login code",
//     html: buildOtpEmailHtml({
//       name: user.name,
//       otp,
//       siteUrl: process.env.SITE_URL || "https://tokun.world",
//     }),
//   });
// } catch (emailErr) {
//   console.error("❌ Email failed (non-fatal):", emailErr?.message);
// }








    return res.json({ success: true, message: "otp_sent_if_email_is_valid" });
  } catch (err) {
    console.error("signup/initiate", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

/* 
// POST /api/auth/signup/verify -> verify OTP and mark account verified
router.post("/signup/verify", async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: "email_and_otp_required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      return res.status(400).json({ success: false, error: "invalid_or_expired_otp" });
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (user.otpExpiresAt < new Date()) {
      return res.status(400).json({ success: false, error: "otp_expired" });
    }
    const claimed = await claimOtpAttempt(user);
    if (!claimed) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (hashOTP(String(otp)) !== user.otpHash) {
      await recordWrongOtp(user, claimed);
      return res.status(400).json({ success: false, error: "invalid_otp" });
    }

    user.isVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.lockedUntil = null;
    await user.save();


    const token = jwt.sign(
      { sub: String(user._id), email: user.email, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );


    // inside success response after issuing 'token'
const orgInfo = user.orgId ? { orgId: user.orgId, userType: user.userType, role: user.role } : null;
 
await ensureMonthlyQuota(user);



return res.json({
  success: true,
  message: "verified", // (or omit for login)
  token,
  user: {
    id: user._id,
    email: user.email,
    name: user.name,
    userType: user.userType,
    role: user.role,
    orgId: user.orgId,
    plan: user.plan,
    monthlyTokensRemaining: user.monthlyTokensRemaining,
  },
});
  } catch (err) {
    console.error("signup/verify", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});
*/




router.post("/signup/verify", otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: "email_and_otp_required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      return res.status(400).json({ success: false, error: "invalid_or_expired_otp" });
    }

    // lockout window
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (user.otpExpiresAt < new Date()) {
      return res.status(400).json({ success: false, error: "otp_expired" });
    }

    const claimed = await claimOtpAttempt(user);
    if (!claimed) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (hashOTP(String(otp)) !== user.otpHash) {
      await recordWrongOtp(user, claimed);
      return res.status(400).json({ success: false, error: "invalid_otp" });
    }

    // OTP OK
    user.isVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.lockedUntil = null;

    // Initialize free plan for IND if not set
    // if (user.userType === "IND" && !user.plan) {
    //   await applyUserPlan(user, "free", "monthly"); // sets monthlyTokensCap, etc.
    // } else {
    //   await user.save();
    // }
   // Initialize free plan for IND if not set
// 🧠 Fix for invited team members
if (user.userType === "TM" && user.orgId) {
  // invited team member - just mark verified, don't touch org or userType
  await user.save();
} else if (user.userType === "IND" && !user.plan) {
  // normal individual signup
  await applyUserPlan(user, "free", "monthly");
} else {
  await user.save();
}

/* Refer & Earn attribution, once, at the moment the account becomes real.

   Attached here rather than at /signup/initiate because an unverified signup
   isn't a person yet — half of them never come back, and crediting a referral
   for one would make the invite count meaningless. Nothing is paid out now
   either: the invite only earns anything once this account makes a prompt sale
   that survives the refund window (cron/referralSettlement.js).

   Best-effort by design — a bad code must never fail a signup. */
try {
  const refCode = req.body?.referralCode || req.body?.ref;
  if (refCode) await attachReferral(user._id, refCode);
} catch (refErr) {
  console.error("Referral attach failed (signup unaffected):", refErr.message);
}

   // signup/verify mein (line ~180 ke aaspaas):
await logActivity({
  type: "USER_REGISTERED",
  title: "New user registered",
  description: `${user.name} joined the platform`,
  actorId: user._id,
  actorName: user.name,
  meta: { email: user.email, userType: user.userType },
});




    // TTL lives in utils/authTokens so signup, login and renew can't drift apart.
    const token = signUserToken(user);
    /* A refresh token alongside the access token, at every login from here on.
       The access token now lasts an hour; this is what the client exchanges for
       the next one, and what lets the session outlive it.
       See utils/authTokens.js and models/RefreshToken.js. */
    const refreshToken = await issueRefreshToken(user, {
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });

    // Optional org info for UI
   // const orgInfo = user.orgId ? { orgId: user.orgId, userType: user.userType, role: user.role } : null;
   let orgInfo=null;
if (user.orgId) {
  const org = await Organization.findById(user.orgId).lean();
  orgInfo = { ...org, userType: user.userType, role: user.role };
}
    // Compute remaining tokens for IND (if you want to show it)
    let tokensRemaining = null;
    if (user.userType === "IND") {
      tokensRemaining = Math.max(
        0,
        (user.monthlyTokensCap || 0) - (user.monthlyTokensUsed || 0)
      ) + (user.extraTokensRemaining || 0);
    }





    return res.json({
      success: true,
      message: "verified",
      token,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        userType: user.userType,
        role: user.role,
        orgId: user.orgId,
        plan: user.plan,
        tokensRemaining,
        // The profile photo — see the note on the same field in login/verify.
        // Without it the auth context has no picture, and every screen that
        // draws the signed-in person's own avatar shows an empty frame.
        avatarUrl: user.avatarUrl || null,
        // you can add other safe fields as needed
      },
      user1: publicUser(user),
      org: orgInfo,
    });
  } catch (err) {
    console.error("signup/verify", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});



/* ----------------------- LOGIN (passwordless OTP) ----------------------- */

// POST /api/auth/login/initiate -> send OTP only if verified account exists
router.post("/login/initiate", otpLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, error: "email_required" });
    const emailCheck = await checkEmailDeliverable(email);
    if (!emailCheck.ok) {
      return res.status(400).json(emailCheck.error === "likely_typo_domain"
        ? { success: false, error: emailCheck.error, suggestion: emailCheck.suggestion }
        : { success: false, error: emailCheck.error });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    /* Same answer whether or not the address has an account, so this endpoint
       can't be used to find out who is registered. Nothing is sent. */
    if (!user) {
      return res.json({ success: true, message: "otp_sent_if_email_is_valid" });
    }

    /* An active lockout survives a new code request.
       This used to set lockedUntil = null unconditionally, which meant the
       ten-minute lock earned by five wrong guesses could be cleared by the
       person who earned it, just by asking for another code. The 5-guess
       counter then bounded nothing: 5 requests per 10 minutes (otpLimiter)
       times 5 guesses each is 25 tries per window against a 4-digit code, and
       the limiter is keyed on IP, so rotating IPs multiplies it. */
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(429).json({
        success: false,
        error: "temporarily_locked",
        message: "Too many incorrect codes. Please wait a few minutes before requesting a new one.",
      });
    }

    const otp = gen4DigitOtp();
    user.otpHash = hashOTP(otp);
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    // Safe to zero now: the branch above has established there is no live lock.
    user.otpAttempts = 0;
    user.lockedUntil = null;
    await user.save();

await sendEmail({
  to: normalizedEmail,
  subject: "Your Tokun.World login code",
  html: buildOtpEmailHtml({
    name: user.name,
    otp,
    siteUrl: siteUrl(),
  }),
    attachments: socialAttachments(),

});



// // ✅ REPLACE KARO:
// try {
//   await sendEmail({
//     to: normalizedEmail,
//     subject: "Your Tokun.World login code",
//     html: buildOtpEmailHtml({
//       name: user.name,
//       otp,
//       siteUrl: process.env.SITE_URL || "https://tokun.world",
//     }),
//   });
// } catch (emailErr) {
//   console.error("❌ Email failed (non-fatal):", emailErr?.message);
// }









    

    return res.json({ success: true, message: "otp_sent_if_email_is_valid" });
  } catch (err) {
    console.error("login/initiate", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/auth/login/verify -> verify OTP and issue JWT
router.post("/login/verify", otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: "email_and_otp_required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      return res.status(400).json({ success: false, error: "invalid_or_expired_otp" });
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (user.otpExpiresAt < new Date()) {
      return res.status(400).json({ success: false, error: "otp_expired" });
    }
    const claimed = await claimOtpAttempt(user);
    if (!claimed) {
      return res.status(429).json({ success: false, error: "temporarily_locked" });
    }
    if (hashOTP(String(otp)) !== user.otpHash) {
      await recordWrongOtp(user, claimed);
      return res.status(400).json({ success: false, error: "invalid_otp" });
    }

    /* A suspended account can still sign in.
       It used to be turned away here, which made the suspension unappealable:
       the one place to ask an admin why is the in-app support chat, and you
       need a session to reach it. Suspension is enforced where it belongs —
       blockIfSuspended in utils/auth.js gates buying, selling, services, hire
       and withdrawals — so signing in grants no ability to transact.

       isDeleted still blocks, because a removed account has nothing to come
       back to. */
    if (user.isDeleted) {
      return res.status(403).json({ success: false, error: "account_deleted" });
    }

    // mongoose.connect()-=>{

      // app.listen('port',=>{
        // applyUserPlan.apply()
        // })
      // }

    // success: clear OTP and create JWT
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.lockedUntil = null;
    if(!user.isVerified)
      user.isVerified=true;
    await user.save();
   await logActivity({
  type: "USER_LOGIN",
  title: "User logged in",
  description: `${user.name} logged into the platform`,
  actorId: user._id,
  actorName: user.name,
  meta: { email: user.email, ip: req.ip },
});



    // Same signer as signup, so a logged-in session and a just-signed-up one
    // carry the same claims and the same lifetime. This site also used to omit
    // userType/role/orgId from the payload that signup included.
    const token = signUserToken(user);
    const refreshToken = await issueRefreshToken(user, {
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });

   // inside success response after issuing 'token'
const orgInfo = user.orgId ? { orgId: user.orgId, userType: user.userType, role: user.role } : null;
await ensureMonthlyQuota(user);

  let organization = null;
    if (user.orgId) {
      organization = await Organization.findById(user.orgId).lean();
    }

  




return res.json({
  success: true,
  message: "verified", // (or omit for login)
  token,
  refreshToken,
  user: {
    id: user._id,
    email: user.email,
    name: user.name,
    userType: user.userType,
    role: user.role,
    orgId: user.orgId,
    plan: user.plan,
    monthlyTokensRemaining: user.monthlyTokensRemaining,
    // See the note on the same field in signup/verify above.
    avatarUrl: user.avatarUrl || null,
    verified: user.isVerified,
  },
  user1: publicUser(user),
  organization: organization
});
  } catch (err) {
    console.error("login/verify", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

/*
// Add team members (OWNER only)
router.post("/org/members/add", requireAuth, async (req, res) => {
  const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD

  try {
    // Check if user is org owner
    if (req.user.userType !== "ORG" || req.user.role !== "Owner" || !req.user.orgId) {
      return res.status(403).json({ success: false, error: "not_org_owner" });
    }
     if (req.user.plan==null) {
      return res.status(403).json({ success: false, error: "not purchase any plan please subscribe enterprise plan" });
    }

    const { members } = req.body; // array of objects: { name, email, role, tokens }
    if (!Array.isArray(members) || members.length === 0) {
      return res.status(400).json({ success: false, error: "members_required" });
    }

    // Get org owner tokens
    const orgOwner = await User.findById(req.user._id);
    let availableTokens = orgOwner.monthlyTokensRemaining || 0;

    const results = [];
    for (const m of members) {
      const { name, email, role, tokens } = m;

      if (!email || !role || !tokens || tokens < 0) {
        results.push({ email, success: false, error: "invalid_member_data" });
        continue;
      }

      if (tokens > availableTokens) {
        results.push({ email, success: false, error: "insufficient_org_tokens" });
        continue;
      }

      // Normalize email
      const normEmail = String(email).toLowerCase().trim();

      const member = await User.findOne({ email: normEmail });

      if (member) {
        // Check if user is already IND or belongs to another org
        if (member.userType === "IND") {
          results.push({ email, success: false, error: "user_already_individual" });
          continue;
        }

        if (member.orgId && member.orgId.toString() !== req.user.orgId.toString()) {
          results.push({ email, success: false, error: "user_belongs_to_another_org" });
          continue;
        }

        // If user is already part of this org, do not change role/tokens (optional: can skip)
        results.push({ email, success: false, error: "user_already_in_org" });
        continue;
      }

      // If user does not exist, create placeholder user
      const newMember = await User.create({
        name: name || email.split("@")[0],
        email: normEmail,
        isVerified: false,
        userType: "TM",
        plan: req.user.plan,
        role,
        orgId: req.user.orgId,
        monthlyTokensRemaining: tokens, // org-assigned tokens
        tokensLastResetDateIST: todayIST, // prevent auto-reset to 200 on first login
      });

      availableTokens -= tokens;

      results.push({ email, created: true, attachedToOrg: true, tokens });
    }

    // Update org owner's remaining tokens
    orgOwner.monthlyTokensRemaining = availableTokens;
    await orgOwner.save();

    return res.json({
      success: true,
      orgId: req.user.orgId,
      results,
      orgTokensRemaining: availableTokens,
    });
  } catch (err) {
    console.error("org/members/add", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});
*/















/* REMOVED: DELETE /delete-all — User.deleteMany({}), no authentication.
 *
 * It carried its own warning ("dangerous - protect this route!") and one guard:
 *
 *   if (process.env.NODE_ENV === "production") return 403;
 *
 * which fails OPEN. NODE_ENV is unset on a developer machine and on any server
 * that forgot to set it, so the guard passes and the delete runs — while
 * MONGO_URI points wherever .env says, which here is the production Cosmos
 * cluster. On 7 Sep 2026 that combination deleted all 76 user accounts during
 * an endpoint sweep. The rows were rebuilt from surviving references
 * (adminactivities carried actorId + actorName + meta.email per login), but 21
 * could not be recovered and token quotas were lost.
 *
 * Not re-added behind auth, because nothing in the product needs it: there is
 * no "reset everything" feature, and a real reset belongs in scripts/ with the
 * dry-run-by-default pattern the rest of that folder uses, not on the public
 * API surface.
 *
 * If a reset helper is ever wanted, the guard must read
 *   if (process.env.NODE_ENV !== "development") return 403;
 * so an unset variable denies. Same inversion is worth checking on any other
 * environment-gated destructive path.
 */



router.get(
  "/google",
  passport.authenticate("google", {
    scope: [
      "profile",
      "email",
      "https://www.googleapis.com/auth/calendar"
    ],
    accessType: "offline",   // 🔥 REQUIRED
    prompt: "consent",       // 🔥 REQUIRED (forces refresh_token)
  })
);

/* ================= GOOGLE CALLBACK ================= */
router.get(
  "/google/callback",
  passport.authenticate("google", { session: false }),
  (req, res) => {
    res.send(`
      <script>
        window.opener.postMessage({ success: true }, "*");
        window.close();
      </script>
    `);
  }
);




/* ================= SESSION ================= */
/**
 * GET /api/auth/session — is this access token still valid?
 *
 * Validity only. This used to also hand back a fresh token whenever the current
 * one was past half its life — which meant any access token, including a stolen
 * one, could be kept alive forever by calling here every half hour, with no
 * refresh token involved and nothing that logout revokes. Renewal belongs to
 * POST /api/auth/refresh, where the refresh token is checked against the
 * database and rotated. `renewed: false` stays in the response so any old
 * client reading it keeps working.
 *
 * requireAuth already rejects an expired or tampered token with 401, so reaching
 * the handler at all means the session is good.
 */
router.get("/session", requireAuth, (req, res) => {
  return res.json({
    success: true,
    valid: true,
    renewed: false,
    ...(req.isAdmin ? { isAdmin: true } : {}),
  });
});

/**
 * POST /api/auth/refresh — trade a refresh token for a fresh pair.
 *
 * Deliberately NOT behind requireAuth. The entire point of this endpoint is to
 * work when the access token has expired, which is exactly when requireAuth
 * would answer 401. The refresh token is the credential here, and it is checked
 * against the database by rotateRefreshToken.
 *
 * Rate limited: this takes an opaque bearer credential and is unauthenticated,
 * which is the shape of thing worth guessing at. Guessing is hopeless against
 * 256 random bits, but the limiter is what makes it hopeless AND cheap for us.
 *
 * Every failure answers 401 with the same shape and a `reason` for the client
 * to log. Distinguishing them in the STATUS code would tell an attacker whether
 * a token they hold is unknown, expired or already-used, and the last of those
 * is the one worth hiding — it confirms they hold something real.
 */
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "too_many_requests" },
});

router.post("/refresh", refreshLimiter, async (req, res) => {
  try {
    const presented = String(req.body?.refreshToken || "");

    const result = await rotateRefreshToken(presented, {
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });

    if (!result.ok) {
      /* reuse_detected is the one worth a log line: it means a refresh token was
         presented twice, and the whole family has just been revoked as a
         result. Either someone's token was copied, or a client retried — but
         only the first of those is worth investigating, and it cannot be found
         later if nothing records it now. */
      if (result.reason === "reuse_detected") {
        console.error("SECURITY refresh token reuse detected — family revoked", {
          ip: req.ip,
          userAgent: req.get("user-agent"),
        });
      }

      return res.status(401).json({
        success: false,
        error: "invalid_refresh_token",
        reason: result.reason,
      });
    }

    /* A retry served out of the rotation grace window — the client presented a
       token it had already spent, within seconds, because it never received the
       replacement. Logged, but as the network event it is: `warn`, not the
       `SECURITY` error above. The distinction is the point of the whole change
       — that error line is what a real stolen token looks like, and it is
       useless if ordinary dropped responses print it too. Worth keeping visible
       so a rising count points at the network rather than at an attacker. */
    if (result.retried) {
      console.warn("refresh retried within grace window (lost response, not a replay)", {
        ip: req.ip,
        userAgent: req.get("user-agent"),
      });
    }

    return res.json({
      success: true,
      token: signUserToken(result.user),
      refreshToken: result.refreshToken,
      expiresIn: USER_TOKEN_TTL,
    });
  } catch (err) {
    console.error("refresh error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

/**
 * POST /api/auth/logout — end THIS session.
 *
 * Revokes the one refresh token presented, so the device logging out cannot
 * silently refresh itself back in. The access token is left to expire on its
 * own, which it does within the hour; killing it early would mean bumping
 * tokenVersion, and that signs the user out everywhere — the wrong behaviour
 * for a logout on one device. "Log out everywhere" is revokeUserSessions().
 *
 * Unauthenticated on purpose, and it always answers 200. A client logging out
 * has often already discarded its access token, and a logout that can fail is a
 * logout the UI has to handle failing — for an operation whose entire job is to
 * discard credentials. Nothing here is disclosed either way.
 */
router.post("/logout", async (req, res) => {
  try {
    await revokeRefreshToken(String(req.body?.refreshToken || ""), "logout");
  } catch (err) {
    console.error("logout error:", err);
  }
  return res.json({ success: true });
});

module.exports = router;


/*
in the above apis still we are only work on free
but free also a have some features and pro and enterprise also 
i want the scenario like if ind updrade to pro added 
 
*/


