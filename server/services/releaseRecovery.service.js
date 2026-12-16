// services/releaseRecovery.service.js
//
// Finishes releases that a restart cut off half way.
//
// escrowRelease.service.js and serviceEscrowRelease.service.js claim a deal
// (fundsStatus → RELEASED/AUTO_RELEASED, releasedAt set) BEFORE calling
// Razorpay, so two paths can never both release it. The cost of that order is
// this window: if the process dies between the claim and releaseTransfer — an
// App Service recycle, a deploy — the deal reads as released while the money is
// still on hold, and nothing retried it, because the hourly cron only looks at
// HELD_BY_TOKUN. transferReleasedAt is written only after Razorpay confirms, so
// "claimed long ago, never confirmed" is exactly the stuck set.

const { releaseTransfer, fetchTransfer } = require("../utils/routeEscrow");
const { reverseTransfer } = require("../utils/routePayouts");

// Comfortably longer than any live release takes, so an in-flight one is
// never picked up.
const STUCK_AFTER_MS = 15 * 60 * 1000;

/**
 * @param {object} args
 * @param {import("mongoose").Model} args.model         HireDeal or ServiceOrder
 * @param {string}   args.sellerAmountField             freelancerAmount | sellerAmount
 * @param {string[]} args.releasedStatuses              fundsStatus values a release claim sets
 * @param {string}   args.label                         for logs
 * @returns {Promise<{ found: number, resumed: number, failed: number }>}
 */
async function resumeStuckReleases({ model, sellerAmountField, releasedStatuses, label }) {
  const stuck = await model.find({
    fundsStatus: { $in: releasedStatuses },
    routeTransferId: { $nin: [null, ""] },
    transferReleasedAt: null,
    releasedAt: { $lte: new Date(Date.now() - STUCK_AFTER_MS) },
  });

  let resumed = 0;
  let failed = 0;

  for (const doc of stuck) {
    try {
      const held = Number(doc.routeHeldAmount || 0);
      // Everything above the payee's share — commission AND its GST — as the
      // release services and escrowSettlement compute it. Capping at the
      // pre-GST commission left the GST inside the payee's transfer.
      const toReverse = held > 0
        ? +Math.max(0, held - Number(doc[sellerAmountField] || 0)).toFixed(2)
        : 0;

      if (toReverse > 0 && !doc.commissionReversedAt) {
        /* The crash may have landed after the reversal but before its flag was
           saved. Razorpay's own count of what has been reversed is the truth,
           so ask before reversing again. */
        const transfer = await fetchTransfer(doc.routeTransferId);
        if (Number(transfer?.amount_reversed || 0) < Math.round(toReverse * 100)) {
          await reverseTransfer(doc.routeTransferId, toReverse);
        }
        await model.updateOne({ _id: doc._id }, { $set: { commissionReversedAt: new Date() } });
      }

      await releaseTransfer(doc.routeTransferId);
      await model.updateOne(
        { _id: doc._id },
        { $set: { routeTransferStatus: "released", transferReleasedAt: new Date(), routeTransferError: "" } }
      );
      resumed++;
      // The bookkeeping after the release (commission record, seller earnings,
      // audit row) may also have been cut off; say so where it will be seen.
      console.error(
        `[ReleaseRecovery] ${label} ${doc._id}: finished a release interrupted after its claim. ` +
          `Check its commission record and the seller's earnings.`
      );
    } catch (err) {
      failed++;
      await model
        .updateOne({ _id: doc._id }, { $set: { routeTransferError: String(err?.message || "resume_failed").slice(0, 500) } })
        .catch(() => {});
      console.error(`[ReleaseRecovery] ${label} ${doc._id}: resume failed:`, err?.message);
    }
  }

  return { found: stuck.length, resumed, failed };
}

module.exports = { resumeStuckReleases, STUCK_AFTER_MS };
