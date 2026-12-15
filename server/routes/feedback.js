const express = require("express");
const multer = require("multer");
const uploadToAzure = require("../utils/uploadToAzure");
const Feedback = require("../models/Feedback");
const User = require("../models/User");
const Notification = require("../models/Notification");
const Sentiment = require("sentiment");
const { sendEmail } = require("../utils/SendEmail");
const { buildOtpEmailHtml } = require("../utils/otpemailtemplate");
/* The OTP template renders its footer glyphs as cid: references, so the
   message has to carry them — see services/emailSocialIcons.js. */
const { socialAttachments } = require("../services/emailSocialIcons");
const { requireAuth } = require("../utils/auth");

function requireAdmin(req, res, next) {
  if (!req.isAdmin) {
    return res.status(403).json({ success: false, error: "forbidden" });
  }
  next();
}

/* Gated per route, not with a blanket router.use — this file genuinely mixes
   three audiences:

     public   send-otp, verify-otp, POST / (submit)   — feedback is collected
              from anyone, including people without a Tokun account; the OTP
              exchange is what proves the address is theirs
     public   GET /top                                — the landing page's
              testimonial strip, rendered before login
     admin    GET /, DELETE /:id, PATCH /:id/status,
              PATCH /:id/testimonial

   All four admin routes were reachable by anyone. The costly one was
   PATCH /:id/testimonial, which sets showOnLanding — the flag GET /top reads —
   so an anonymous caller could publish arbitrary feedback text onto the
   marketing page. DELETE was unauthenticated destruction, and GET / dumped
   every submitter's email.

   Deliberately NOT changed here: GET /my?email= still takes any address and
   returns that person's feedback. Locking it to req.user.email would remove the
   logged-out lookup that MyFeedbackPage.tsx offers by design (a form for people
   who submitted without an account). That is a product call, not a drive-by
   edit — flagged rather than silently changed. */

// Best-effort: notify the submitter (if they have a Tokun account under the
// same email) that their feedback was acted on. Never throws — a notification
// failure shouldn't block the admin action that triggered it.
async function notifyFeedbackSubmitter(feedback, { type, message }) {
  try {
    if (!feedback?.email) return;
    const user = await User.findOne({ email: feedback.email.toLowerCase() });
    if (!user) return;
    await Notification.create({
      receiverUserId: user._id,
      senderName: "Tokun",
      type,
      message,
    });
  } catch (err) {
    console.error("notifyFeedbackSubmitter failed:", err?.message || err);
  }
}

const router = express.Router();
const sentiment = new Sentiment();

// In-memory OTP store: email -> { otp, expiresAt, verified }
const otpStore = new Map();

// Screenshots go to Azure Blob, not the App Service filesystem.
//
// They used to land in ./uploads/feedback via multer diskStorage. That path is
// inside the deployed app directory, which the deploy pipeline replaces on every
// release — so screenshots silently disappeared whenever the backend shipped.
// Every other upload in this codebase (avatars, KYC, report screenshots, chat
// attachments) already goes to Blob; feedback was the odd one out.
//
// memoryStorage because uploadToAzure takes a Buffer. Limits mirror the report
// upload route so the two behave the same.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
  fileFilter: (req, file, cb) => {
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.mimetype)) {
      return cb(new Error("Only image files are allowed"));
    }
    cb(null, true);
  },
});

// POST /api/feedback/send-otp
router.post("/send-otp", async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ success: false, error: "email_required" });
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: "invalid_email" });
    }
    // One code a minute per address: this sends real email to whatever is typed.
    const prior = otpStore.get(email.toLowerCase());
    if (prior && prior.sentAt && Date.now() - prior.sentAt < 60 * 1000) {
      return res.status(429).json({ success: false, error: "otp_recently_sent" });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

    otpStore.set(email.toLowerCase(), { otp, expiresAt, verified: false, attempts: 0, sentAt: Date.now() });

    const html = buildOtpEmailHtml({ name: name || "there", otp });
    await sendEmail({
      to: email,
      subject: "Tokun Feedback – Your OTP",
      html,
      attachments: socialAttachments(),
      text: `Your OTP for Tokun feedback is: ${otp}. It expires in 5 minutes.`,
    });

    res.json({ success: true });
  } catch (err) {
    console.error("send-otp error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/feedback/verify-otp
router.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;
  if (typeof email !== "string" || !email || !otp) return res.status(400).json({ success: false, error: "email_and_otp_required" });

  const record = otpStore.get(email.toLowerCase());
  if (!record) return res.status(400).json({ success: false, error: "otp_not_found" });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email.toLowerCase());
    return res.status(400).json({ success: false, error: "otp_expired" });
  }
  if (record.otp !== String(otp)) {
    /* Five wrong guesses burn the code. It is six digits for five minutes with
       no limit otherwise, which is guessable by brute force. */
    record.attempts = (record.attempts || 0) + 1;
    if (record.attempts >= 5) {
      otpStore.delete(email.toLowerCase());
      return res.status(429).json({ success: false, error: "otp_attempts_exceeded" });
    }
    return res.status(400).json({ success: false, error: "otp_invalid" });
  }

  record.verified = true;
  res.json({ success: true });
});

// POST /api/feedback
router.post("/", upload.array("screenshots", 5), async (req, res) => {
  try {
    const { experience, name, email, role, rating, issue, noteType } = req.body;

    if (!experience || !name || !email || !rating) {
      return res.status(400).json({ success: false, error: "missing_required_fields" });
    }

    const record = otpStore.get(email.toLowerCase());
    if (!record || !record.verified) {
      return res.status(403).json({ success: false, error: "email_not_verified" });
    }

    const result = sentiment.analyze(experience);
    let sentimentLabel = "neutral";
    if (result.score > 0) sentimentLabel = "positive";
    else if (result.score < 0) sentimentLabel = "negative";

    // Absolute Blob URLs now, not "/uploads/feedback/…". The client's mediaUrl()
    // passes absolute URLs through untouched, so old relative paths already in
    // the database keep resolving against the API exactly as before.
    let screenshots = [];
    try {
      screenshots = await Promise.all(
        (req.files || []).map((f) =>
          uploadToAzure(f.buffer, f.originalname, "feedback-screenshots")
        )
      );
    } catch (uploadErr) {
      // The written feedback is the part that matters — losing it because a
      // screenshot upload failed would be worse than saving it without images.
      console.error("Feedback screenshot upload failed:", uploadErr?.message);
    }

    const feedback = new Feedback({
      experience,
      name,
      email: email.toLowerCase(),
      role,
      rating,
      issue: issue || "",
      // Anything other than the two known values falls back to "issue", so a
      // malformed or absent field can't slip an unknown type into the enum.
      noteType: noteType === "suggestion" ? "suggestion" : "issue",
      screenshots,
      sentiment: sentimentLabel,
    });

    await feedback.save();
    otpStore.delete(email.toLowerCase()); // clear after use
    res.json({ success: true, feedback });
  } catch (err) {
    console.error("Add feedback error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/feedback/my?email=user@example.com
// Own feedback only: the address comes from the session, never the query —
// ?email= used to return anyone's feedback without a login.
router.get("/my", requireAuth, async (req, res) => {
  try {
    const email = String(req.user?.email || "").toLowerCase();
    if (!email) return res.json({ success: true, feedbacks: [] });
    const feedbacks = await Feedback.find({ email }).sort({ createdAt: -1 });
    res.json({ success: true, feedbacks });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// DELETE /api/feedback/:id (admin)
router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    await Feedback.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// PATCH /api/feedback/:id/status (admin)
router.patch("/:id/status", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const fb = await Feedback.findByIdAndUpdate(req.params.id, { status }, { new: true });

    if (fb && (status === "reviewed" || status === "resolved")) {
      notifyFeedbackSubmitter(fb, {
        type: "FEEDBACK_STATUS_UPDATED",
        message:
          status === "resolved"
            ? "Your feedback has been resolved. Thanks for helping us improve Tokun!"
            : "Your feedback has been reviewed by our team.",
      });
    }

    res.json({ success: true, feedback: fb });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// PATCH /api/feedback/:id/testimonial (admin) — approve/unapprove for landing page display
router.patch("/:id/testimonial", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { showOnLanding } = req.body;
    const fb = await Feedback.findByIdAndUpdate(req.params.id, { showOnLanding: !!showOnLanding }, { new: true });

    if (fb && showOnLanding) {
      notifyFeedbackSubmitter(fb, {
        type: "FEEDBACK_FEATURED",
        message: "Your feedback is now featured as a testimonial on our landing page!",
      });
    }

    res.json({ success: true, feedback: fb });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/feedback (admin) — every submission, with submitter emails
router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const feedbacks = await Feedback.find().sort({ createdAt: -1 });
    res.json({ success: true, feedbacks });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/feedback/top — only feedback an admin has explicitly approved for the landing page
router.get("/top", async (req, res) => {
  try {
    // Public and unauthenticated: never the submitter's email or internal notes.
    const approved = await Feedback.find({ showOnLanding: true })
      .select("experience name role rating createdAt")
      .sort({ createdAt: -1 })
      .limit(9);
    res.json({ success: true, count: approved.length, feedbacks: approved });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports = router;
