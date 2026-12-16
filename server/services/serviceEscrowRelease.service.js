// services/serviceEscrowRelease.service.js
//
// Mirrors escrowRelease.service.js for HireDeal — single shared implementation
// of "release service-order escrow to the seller's wallet". Used by both the
// buyer's approve-work action and the hourly auto-release cron, so the
// credit/commission logic only ever exists once and an atomic status claim
// prevents the same order from ever being credited twice.

const ServiceOrder = require("../models/ServiceOrder");
const User = require("../models/User");
const PlatformWallet = require("../models/PlatformWallet");
const { releaseTransfer } = require("../utils/routeEscrow");
const { reverseTransfer } = require("../utils/routePayouts");
const { alertEscrowTransferMissing } = require("./adminAlertEmail.service");
const { logActivity, SYSTEM_ACTOR } = require("../utils/activityLogger");

// Statuses an order may be released from — never DISPUTED or a terminal
// state. See the matching note in escrowRelease.service.js.
const RELEASABLE_STATUSES = ["FUNDED", "IN_PROGRESS", "WORK_SUBMITTED", "REVISION_REQUESTED"];

class ServiceEscrowAlreadyReleasedError extends Error {
  constructor() {
    super("service_escrow_already_released_or_not_eligible");
    this.code = "SERVICE_ESCROW_ALREADY_RELEASED_OR_NOT_ELIGIBLE";
  }
}

/**
 * @param {string} orderId
 * @param {"buyer_approved"|"admin_released"|"auto_released"} releasedBy
 * @returns {Promise<{ order: object, wallet: object }>}
 */
/* `actor` mirrors escrowRelease.service.js — releasedBy is the path, actor is
   the person. See that file for the full reasoning. */
async function releaseServiceEscrowToSeller(orderId, releasedBy, actor = null) {
  const isAuto = releasedBy === "auto_released";
  const now = new Date();

  const claimUpdate = {
    fundsStatus: isAuto ? "AUTO_RELEASED" : "RELEASED_TO_SELLER",
    status: "COMPLETED",
    approvedAt: now,
    releasedAt: now,
  };
  if (isAuto) {
    claimUpdate.autoReleased = true;
    claimUpdate.autoReleasedAt = now;
  }

  // new:false: the pre-claim status is what a failed release restores.
  // Auto releases only what the cron selects (WORK_SUBMITTED); see
  // escrowRelease.service.js.
  const order = await ServiceOrder.findOneAndUpdate(
    {
      _id: orderId,
      fundsStatus: "HELD_BY_TOKUN",
      status: isAuto ? "WORK_SUBMITTED" : { $in: RELEASABLE_STATUSES },
    },
    { $set: claimUpdate },
    { new: false }
  );

  if (!order) {
    throw new ServiceEscrowAlreadyReleasedError();
  }
  const priorStatus = order.status;
  Object.assign(order, claimUpdate);

  // Once Razorpay has released the hold the catch must not revert — see
  // escrowRelease.service.js.
  let transferReleased = false;

  try {
    // The money is held by Razorpay as an on_hold transfer, so "release" means
    // telling Razorpay to let it go — it then settles to the seller's linked
    // account on that account's own schedule.
    //
    // No transfer id: refuse rather than credit the internal Wallet, which
    // paid the seller twice once the hold settled. See the matching note in
    // escrowRelease.service.js.
    if (!order.routeTransferId) {
      if (!order.transferMissingAlertedAt) {
        await ServiceOrder.updateOne({ _id: order._id }, { $set: { transferMissingAlertedAt: now } });
        alertEscrowTransferMissing({
          orderTitle: order.serviceTitle,
          orderId: order._id,
          orderKind: "service",
          amount: Number(order.sellerAmount || 0),
        }).catch((e) => console.error("alertEscrowTransferMissing failed (service):", e));
      }
      throw new Error("route_transfer_missing");
    }

    /* Commission out of the hold first — see the matching note in
       escrowRelease.service.js. The hold carries the whole payment now so
       that a dispute can pay the seller all of it; on a clean completion
       Tokun's cut has to be reversed back out before the rest is released.
       0 on bookings funded before that change, where it was never held.
       Everything above sellerAmount, GST on the fees included. */
    const held = Number(order.routeHeldAmount || 0);
    const toReverse = held > 0
      ? +Math.max(0, held - Number(order.sellerAmount || 0)).toFixed(2)
      : 0;

    // Once only — a failed release is retried by the cron. See escrowRelease.service.js.
    if (toReverse > 0 && !order.commissionReversedAt) {
      await reverseTransfer(order.routeTransferId, toReverse);
      await ServiceOrder.updateOne({ _id: order._id }, { $set: { commissionReversedAt: new Date() } });
    }

    await releaseTransfer(order.routeTransferId);
    transferReleased = true;
    await ServiceOrder.updateOne(
      { _id: order._id },
      { $set: { routeTransferStatus: "released", transferReleasedAt: now, routeTransferError: "" } }
    );
    order.routeTransferStatus = "released";
    order.transferReleasedAt = now;

    try {
      // Tokun's earnings: seller commission + buyer platform fee, both net of
      // GST. The GST on each is recorded separately below — it's collected for
      // the government, so it must stay out of revenue and out of the balance
      // an admin can withdraw.
      const totalCommission = Number(order.platformFee || 0) + Number(order.clientFee || 0);
      await PlatformWallet.recordCommission(totalCommission, {
        source: "service_purchase",
        refId: order._id,
        description: `Commission: "${order.serviceTitle}"`,
      });

      const totalGst = Number(order.platformFeeGst || 0) + Number(order.clientFeeGst || 0);
      await PlatformWallet.recordGst(totalGst, {
        source: "service_purchase",
        refId: order._id,
        description: `GST on fees: "${order.serviceTitle}"`,
      });
    } catch (revErr) {
      console.error("PlatformWallet commission record failed (service_purchase):", revErr);
    }

    await User.findByIdAndUpdate(order.sellerId, {
      $inc: { totalEarnings: order.sellerAmount, completedDeals: 1 },
    });

    // Written here for the same reason as the hire path: buyer-approved, admin
    // force-release and the cron all pass through this one function.
    await logActivity({
      type: "ESCROW_RELEASED",
      title: `Escrow released to seller — ₹${Number(order.sellerAmount || 0)}`,
      description: `"${order.serviceTitle}" · path: ${releasedBy}`,
      actor: actor || SYSTEM_ACTOR,
      target: { id: order._id, type: "ServiceOrder", name: order.serviceTitle },
      amount: Number(order.sellerAmount || 0),
      before: { fundsStatus: "HELD_BY_TOKUN", status: priorStatus },
      after: { fundsStatus: order.fundsStatus, status: order.status },
      meta: {
        releasedBy,
        sellerId: String(order.sellerId),
        buyerId: String(order.buyerId),
        platformFee: Number(order.platformFee || 0),
        clientFee: Number(order.clientFee || 0),
        routeTransferId: order.routeTransferId || null,
        settledVia: order.routeTransferId ? "razorpay_route" : "wallet_ledger",
      },
    });

    return { order, wallet: null };
  } catch (err) {
    if (transferReleased) {
      // Money already moved; only bookkeeping failed. Keep the release.
      console.error(
        `serviceEscrowRelease: post-release step failed for service order ${order._id} (release stands):`,
        err
      );
      await ServiceOrder.updateOne(
        { _id: order._id },
        { $set: { routeTransferError: String(err?.message || "post_release_failed").slice(0, 500) } }
      ).catch(() => {});
      return { order, wallet: null };
    }

    // The release itself failed after we already claimed the order — revert the
    // claim so it's retryable instead of leaving it stuck "released" with no
    // money ever having moved.
    //
    // This is the safe-failure direction the whole design turns on: the
    // transfer is still on_hold at Razorpay, so nothing has reached the seller,
    // and the hourly auto-release cron will pick this order up again.
    await ServiceOrder.findByIdAndUpdate(orderId, {
      $set: {
        fundsStatus: "HELD_BY_TOKUN",
        // Back to where it was — see escrowRelease.service.js.
        status: priorStatus || "WORK_SUBMITTED",
        routeTransferError: String(err?.message || "release_failed").slice(0, 500),
      },
      $unset: {
        approvedAt: "",
        releasedAt: "",
        ...(isAuto ? { autoReleased: "", autoReleasedAt: "" } : {}),
      },
    });
    throw err;
  }
}

module.exports = { releaseServiceEscrowToSeller, ServiceEscrowAlreadyReleasedError };
