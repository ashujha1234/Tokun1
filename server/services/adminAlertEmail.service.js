// Alerts to the Tokun team for things that sit in a queue until a human acts.
//
// Every one of these already created an ADMIN_* notification — visible only to
// someone who happens to open the admin panel. That's fine for a dashboard
// count and useless as a work queue: a dispute escalated at 6pm on Friday, a
// refund request, an intro video blocking a creator from earning, a reported
// product still on sale — all of them wait, silently, for the next time someone
// logs in.
//
// One recipient, ADMIN_ALERT_EMAIL, falling back to SUPPORT_EMAIL and then to
// the address Tokun sends from (so alerts still land somewhere real rather than
// vanishing if the env var was never set). Comma-separated addresses work —
// nodemailer accepts them as-is.

const { ACCENT, SITE, escapeHtml, rupees, onDate, orderIdRow, sendShellEmail } = require("./emailLayout");
const { formatOrderId } = require("../utils/orderId");

const adminRecipient = () =>
  process.env.ADMIN_ALERT_EMAIL || process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "";

/**
 * The one shape all of these take: what happened, the facts, and a link
 * straight into the admin screen that clears it.
 *
 * @param {object} args
 * @param {string} args.subject
 * @param {string} args.heading
 * @param {string} args.introHtml
 * @param {Array}  [args.rows]
 * @param {string} args.adminPath   path within the admin panel
 * @param {string} [args.ctaLabel]
 * @param {string} [args.accent]
 * @param {string} [args.footerNote]
 */
async function sendAdminAlert({
  subject,
  heading,
  introHtml,
  rows,
  adminPath,
  ctaLabel = "Open the admin panel",
  accent = ACCENT.warn,
  footerNote = "This is queued in the admin panel until someone actions it — nothing moves on its own.",
}) {
  const to = adminRecipient();
  if (!to) return;

  return sendShellEmail({
    to,
    subject: `[Tokun admin] ${subject}`,
    heading,
    accent,
    introHtml,
    rows,
    cta: { label: ctaLabel, href: `${SITE}${adminPath}` },
    footerNote,
    receivingBecause: "your place on the Tokun.World admin alert list",
  });
}

exports.sendAdminAlert = sendAdminAlert;

/** A dispute neither side could settle. Money is frozen until Tokun decides. */
exports.alertDisputeEscalated = async ({ orderTitle, orderId, amount, buyerName, sellerName, reason }) =>
  sendAdminAlert({
    subject: `Dispute escalated — "${orderTitle || formatOrderId(orderId)}"`,
    heading: "A dispute needs a decision",
    accent: ACCENT.danger,
    introHtml: `The two parties couldn't settle <strong style="color:#fff">${escapeHtml(
      orderTitle || formatOrderId(orderId) || "an order"
    )}</strong> between themselves, so it's been escalated to Tokun. The payment is frozen until someone rules on it.`,
    rows: [
      /* Falls back to the id in the same form the row below prints it, so a
         titleless order is not named two different ways in one email. */
      { label: "Order", value: orderTitle || formatOrderId(orderId) || "—" },
      /* The admin opening this has to find the order in the panel, and the
         title is not what the panel is keyed on. */
      orderIdRow(orderId),
      { label: buyerName ? "Client" : "", value: buyerName || "" },
      { label: sellerName ? "Creator" : "", value: sellerName || "" },
      { label: amount ? "Payment held" : "", value: amount ? rupees(amount) : "", emphasis: true },
      { label: reason ? "Stated reason" : "", value: reason || "" },
    ],
    adminPath: "/admin/disputes",
    ctaLabel: "Review the dispute",
    footerNote:
      "Both sides have been emailed that it's with us. Until it's decided, neither the creator gets paid nor the client refunded.",
  });

/** A buyer wants their money back on a prompt. 24-hour window, so it's timed. */
exports.alertRefundRequested = async ({ itemTitle, buyerName, amount, reason, requestedAt }) =>
  sendAdminAlert({
    subject: `Refund requested — "${itemTitle || "a product"}"`,
    heading: "A refund is waiting for review",
    introHtml: `${escapeHtml(buyerName || "A buyer")} has requested a refund on <strong style="color:#fff">${escapeHtml(
      itemTitle || "a product"
    )}</strong>.`,
    rows: [
      { label: "Product", value: itemTitle || "—" },
      { label: "Buyer", value: buyerName || "—" },
      { label: amount ? "Amount" : "", value: amount ? rupees(amount) : "", emphasis: true },
      { label: reason ? "Reason given" : "", value: reason || "" },
      { label: requestedAt ? "Requested" : "", value: requestedAt ? onDate(requestedAt) : "" },
    ],
    adminPath: "/admin/refunds",
    ctaLabel: "Review the refund",
    footerNote:
      "The buyer has been told to expect a decision within 1–2 working days. Approving reverses the seller's share as well, so check the sale before you do.",
  });

/**
 * An intro video is sitting unreviewed.
 *
 * Worth an alert on its own: this review is a gate. Until it's cleared the
 * creator cannot list a single service or accept any hire work, so every hour
 * it sits in the queue is an hour they're locked out of earning.
 */
exports.alertIntroVideoReviewNeeded = async ({ creatorName, creatorEmail, profileId, videoUrl }) =>
  sendAdminAlert({
    subject: `Intro video to review — ${creatorName || creatorEmail || "a creator"}`,
    heading: "A creator is waiting to be unlocked",
    accent: ACCENT.info,
    introHtml: `${escapeHtml(
      creatorName || "A creator"
    )} has submitted an intro video for review. Until it's approved they can't list services or accept project requests.`,
    rows: [
      { label: "Creator", value: creatorName || "—" },
      { label: creatorEmail ? "Email" : "", value: creatorEmail || "" },
      /* Both this row and the button below go to the review queue, not to the
         raw blob URL.

         An admin does not want the file on its own: approving or rejecting
         happens on the dashboard, next to the creator's profile and the
         approve/reject controls. Sending them to a bare .mp4 means watching it
         and then finding the queue themselves.

         The row is still called "Video" because that is what they are going to
         look at; profileId only survives as a last-resort identifier when the
         alert predates the URL being recorded. */
      {
        label: videoUrl || profileId ? "Video" : "",
        value: videoUrl || profileId ? "Open in the review queue" : "",
        href: `${SITE}/admin/dashboard?tab=freelancers`,
      },
    ],
    adminPath: "/admin/dashboard?tab=freelancers",
    ctaLabel: "Review the video",
    footerNote:
      "The creator has been told reviews usually take under a working day, and they're emailed either way once you decide.",
  });

/** A product was reported and is still visible until someone looks. */
exports.alertProductReported = async ({ productTitle, productId, reporterName, reason, sellerName }) =>
  sendAdminAlert({
    subject: `Product reported — "${productTitle || productId}"`,
    heading: "A product has been reported",
    introHtml: `${escapeHtml(reporterName || "Someone")} reported <strong style="color:#fff">${escapeHtml(
      productTitle || String(productId || "a product")
    )}</strong>.`,
    rows: [
      { label: "Product", value: productTitle || String(productId || "—") },
      { label: sellerName ? "Seller" : "", value: sellerName || "" },
      { label: reporterName ? "Reported by" : "", value: reporterName || "" },
      { label: reason ? "Reason" : "", value: reason || "" },
    ],
    adminPath: "/admin/prompt-validation",
    ctaLabel: "Review the report",
    footerNote:
      "The seller has been emailed that a report was filed. If the product is still listed, it stays on sale until someone acts on this.",
  });

/** A release was refused because the order has no Route transfer on record.
    Money only moves through Razorpay Route, so there is nothing safe to
    release until the transfer id is known — crediting the internal wallet
    instead would pay the seller twice once the hold settles. */
exports.alertEscrowTransferMissing = async ({ orderTitle, orderId, orderKind, amount }) =>
  sendAdminAlert({
    subject: `Release blocked, no Route transfer — "${orderTitle || formatOrderId(orderId)}"`,
    heading: "A payout is waiting on a missing transfer",
    accent: ACCENT.danger,
    introHtml: `<strong style="color:#fff">${escapeHtml(
      orderTitle || formatOrderId(orderId) || "An order"
    )}</strong> is due for release, but no Razorpay Route transfer is recorded on it, so nothing was released. Find the transfer for this payment in the Razorpay dashboard and release or refund it from there.`,
    rows: [
      { label: "Order", value: orderTitle || formatOrderId(orderId) || "—" },
      orderIdRow(orderId),
      { label: "Type", value: orderKind === "service" ? "Service booking" : "Hire deal" },
      { label: amount ? "Seller share" : "", value: amount ? rupees(amount) : "", emphasis: true },
    ],
    adminPath: "/admin/escrow",
    ctaLabel: "Open escrow",
    footerNote:
      "The hourly release will keep skipping this order until a transfer id is recorded on it. You are emailed once per order.",
  });
