// // // routes/purchaseRoutes.js
// // const express = require("express");
// // const router = express.Router();
// // const Razorpay = require("../utils/razorpay");
// // const Prompt = require("../models/Prompt");
// // const Purchase = require("../models/Purchase");
const CommissionRebate = require("../models/CommissionRebate");
// // const { requireAuth } = require("../utils/auth");
// // const { logActivity } = require("../utils/activityLogger");
// // const crypto = require('crypto');


// // // POST /api/purchase/create-order/:promptId
// // router.post("/create-order/:promptId", requireAuth,requireKycVerified, async (req, res) => {
// //   try {
// //     const { promptId } = req.params;
// //     const prompt = await Prompt.findById(promptId);
// //     if (!prompt) return res.status(404).json({ success: false, error: "prompt_not_found" });
// // // ✅ Check if exclusive prompt already sold
// // if (prompt.exclusive && prompt.sold) {
// //   return res.status(400).json({ success: false, error: "prompt_already_sold" });
// // }
// //     // Amount in paise (Razorpay works in smallest currency unit)
// //     const amount = Math.round(prompt.tokun_price * 100); // tokun_price * 100
// // const shortReceipt = `p${prompt._id.toString().slice(-6)}u${req.user._id.toString().slice(-6)}`;
// // // example: p12ab34u56cd78

// //     const order = await Razorpay.orders.create({
// //       amount,
// //       currency: "INR",
// //       receipt: shortReceipt,
// //    //   payment_capture: 1, // auto capture
// //     });
// //     console.log(order);
// //     res.json({ success: true, order, prompt: { id: prompt._id, title: prompt.title, price: prompt.price } });
// //   } catch (err) {
// //     console.error("Razorpay create order error:", err);
// //     res.status(500).json({ success: false, error: "server_error" });
// //   }
// // });



// // // POST /api/purchase/verify/:promptId
// // router.post("/verify/:promptId", requireAuth, async (req, res) => {
// //   try {
// //     const { promptId } = req.params;
// //     const { razorpayPaymentId, razorpayOrderId, razorpaySignature, pricePaid } = req.body;

// //     const prompt = await Prompt.findById(promptId);
// //     if (!prompt) return res.status(404).json({ success: false, error: "prompt_not_found" });

// //     if (prompt.exclusive && prompt.sold) {
// //   return res.status(400).json({ success: false, error: "prompt_already_sold" });
// // }
// //     // Verify signature
// //     const generatedSignature = crypto
// //       .createHmac("sha256", "<REDACTED — was a hardcoded Razorpay key_secret>")
// //       .update(razorpayOrderId + "|" + razorpayPaymentId)
// //       .digest("hex");

// //       console.log(generatedSignature);
// //     console.log(razorpaySignature);
// //     if (generatedSignature !== razorpaySignature) {
// //       return res.status(400).json({ success: false, error: "invalid_payment_signature" });
// //     }

// //     // Check if already purchased
// //     const alreadyPurchased = await Purchase.findOne({ buyer: req.user._id, prompt: promptId });
// //     if (alreadyPurchased) return res.status(400).json({ success: false, error: "already_purchased" });

// //     // Save purchase record
// //     const purchase = await Purchase.create({
// //       buyer: req.user._id,
// //       prompt: prompt._id,
// //       pricePaid, // amount buyer paid = tokun_price
// //       razorpayPaymentId,
// //       razorpayOrderId,
// //       paymentStatus: "SUCCESS",
// //       promptSnapshot: {
// //         title: prompt.title,
// //         description: prompt.description,
// //         promptText: prompt.promptText,
// //         attachment: prompt.attachment,
// //         uploadCode: prompt.uploadCode,
// //         originalPrice: prompt.price, // seller revenue
// //       },
// //     });

// //     if (prompt.exclusive) {
// //   prompt.sold = true;
// // }

// //     // Update prompt stats
// //     prompt.salesCount += 1;
// //     prompt.totalRevenue += prompt.price; // seller earns only original price
// //     await prompt.save();

// //     // Update buyer's purchasedPrompts
// //     req.user.purchasedPrompts.push(purchase._id);
// //     await req.user.save();
      
// //    // ✅ YE ADD KARO YAHAN
// // await logActivity({
// //   type: "PRODUCT_PURCHASED",
// //   title: "Product purchased",
// //   description: `${req.user.name} bought "${prompt.title}"`,
// //   actorId: req.user._id,
// //   actorName: req.user.name,
// //   targetId: prompt._id,
// //   targetType: "Prompt",
// //   targetName: prompt.title,
// //   meta: {
// //     price: pricePaid,
// //     promptId: String(prompt._id),
// //     razorpayPaymentId,
// //   },
// // });





// //     res.json({ success: true, purchase });
// //   } catch (err) {
// //     console.error("Verify purchase error:", err);
// //     res.status(500).json({ success: false, error: "server_error" });
// //   }
// // });



// // // routes/purchaseRoutes.js (same router)
// // router.get("/history", requireAuth, async (req, res) => {
// //   try {
// //     const purchases = await Purchase.find({ buyer: req.user._id })
// //       .sort({ purchasedAt: -1 })
// //       .populate("prompt", "title free price deleted");

// //     res.json({ success: true, purchases });
// //   } catch (err) {
// //     console.error("Buyer history error:", err);
// //     res.status(500).json({ success: false, error: "server_error" });
// //   }
// // });



// // router.get("/analytics/sales", async (req, res) => {
// //   try {
// //     const monthlySales = await Purchase.aggregate([
// //       {
// //         $group: {
// //           _id: {
// //             year: { $year: "$createdAt" },
// //             month: { $month: "$createdAt" }
// //           },
// //           totalSales: { $sum: 1 },        // kitne prompts bike
// //           revenue: { $sum: "$pricePaid"} // optional
// //         }
// //       },
// //       { $sort: { "_id.year": 1, "_id.month": 1 } }
// //     ]);

// //     res.json({ success: true, monthlySales });

// //   } catch (err) {
// //     res.status(500).json({ success: false });
// //   }
// // });


// // module.exports = router;


// // routes/purchaseRoutes.js  — sirf verify endpoint dikhaya hai, baaki wahi rahega
// // Bas yeh 2 cheezein add karo:
// //   1. Top mein:  const Wallet = require("../models/Wallet");
// //   2. verify route mein prompt.save() ke baad:  await Wallet.creditSale(...)





// // ── FULL verify route (replace karo apna) ──────────────────────────────────
// const express = require("express");
// const router = express.Router();
// const Razorpay = require("../utils/razorpay");
// const Prompt = require("../models/Prompt");
// const Purchase = require("../models/Purchase");
// const Wallet = require("../models/Wallet");           // ← NEW
// const { requireAuth } = require("../utils/auth");
// const { logActivity } = require("../utils/activityLogger");
// const crypto = require("crypto");


// // POST /api/purchase/create-order/:promptId
// router.post("/create-order/:promptId", requireAuth, requireKycVerified, async (req, res) => {
//   try {
//     const { promptId } = req.params;
//     const prompt = await Prompt.findById(promptId);
//     if (!prompt) return res.status(404).json({ success: false, error: "prompt_not_found" });

//     if (prompt.exclusive && prompt.sold) {
//       return res.status(400).json({ success: false, error: "prompt_already_sold" });
//     }

//     const amount = Math.round(prompt.tokun_price * 100);
//     const shortReceipt = `p${prompt._id.toString().slice(-6)}u${req.user._id.toString().slice(-6)}`;

//     const order = await Razorpay.orders.create({
//       amount,
//       currency: "INR",
//       receipt: shortReceipt,
//     });

//     console.log(order);
//     res.json({ success: true, order, prompt: { id: prompt._id, title: prompt.title, price: prompt.price } });
//   } catch (err) {
//     console.error("Razorpay create order error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // POST /api/purchase/verify/:promptId
// router.post("/verify/:promptId", requireAuth, async (req, res) => {
//   try {
//     const { promptId } = req.params;
//     const { razorpayPaymentId, razorpayOrderId, razorpaySignature, pricePaid } = req.body;

//     const prompt = await Prompt.findById(promptId);
//     if (!prompt) return res.status(404).json({ success: false, error: "prompt_not_found" });

//     if (prompt.exclusive && prompt.sold) {
//       return res.status(400).json({ success: false, error: "prompt_already_sold" });
//     }

//     // Verify signature
//     const generatedSignature = crypto
//       .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "<REDACTED — was a hardcoded Razorpay key_secret>")
//       .update(razorpayOrderId + "|" + razorpayPaymentId)
//       .digest("hex");

//     if (generatedSignature !== razorpaySignature) {
//       return res.status(400).json({ success: false, error: "invalid_payment_signature" });
//     }

//     // Already purchased?
//     const alreadyPurchased = await Purchase.findOne({ buyer: req.user._id, prompt: promptId });
//     if (alreadyPurchased) return res.status(400).json({ success: false, error: "already_purchased" });

//     // Save purchase record
//     const purchase = await Purchase.create({
//       buyer: req.user._id,
//       prompt: prompt._id,
//       pricePaid,
//       razorpayPaymentId,
//       razorpayOrderId,
//       paymentStatus: "SUCCESS",
//       promptSnapshot: {
//         title: prompt.title,
//         description: prompt.description,
//         promptText: prompt.promptText,
//         attachment: prompt.attachment,
//         uploadCode: prompt.uploadCode,
//         originalPrice: prompt.price,
//       },
//     });

//     if (prompt.exclusive) {
//       prompt.sold = true;
//     }

//     // Update prompt stats
//     prompt.salesCount += 1;
//     prompt.totalRevenue += prompt.price;
//     await prompt.save();

//     // ── Credit seller's wallet ──────────────────────────────────────── NEW ──
//     // prompt.seller  = the uploader's userId (adjust field name if different)
//     const sellerId = prompt.seller || prompt.uploadedBy || prompt.creator;
//     if (sellerId) {
//       try {
//         await Wallet.creditSale(sellerId, prompt.price, {
//           purchaseId: purchase._id,
//           promptId: prompt._id,
//           promptTitle: prompt.title,
//         });
//       } catch (walletErr) {
//         // wallet credit fail hone pe bhi purchase success return karo
//         console.error("⚠️ Wallet credit failed (purchase still success):", walletErr.message);
//       }
//     }
//     // ─────────────────────────────────────────────────────────────────────────

//     // Update buyer's purchasedPrompts
//     req.user.purchasedPrompts.push(purchase._id);
//     await req.user.save();

//     await logActivity({
//       type: "PRODUCT_PURCHASED",
//       title: "Product purchased",
//       description: `${req.user.name} bought "${prompt.title}"`,
//       actorId: req.user._id,
//       actorName: req.user.name,
//       targetId: prompt._id,
//       targetType: "Prompt",
//       targetName: prompt.title,
//       meta: {
//         price: pricePaid,
//         promptId: String(prompt._id),
//         razorpayPaymentId,
//       },
//     });

//     res.json({ success: true, purchase });
//   } catch (err) {
//     console.error("Verify purchase error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // GET /api/purchase/history
// router.get("/history", requireAuth, async (req, res) => {
//   try {
//     const purchases = await Purchase.find({ buyer: req.user._id })
//       .sort({ purchasedAt: -1 })
//       .populate("prompt", "title free price deleted");

//     res.json({ success: true, purchases });
//   } catch (err) {
//     console.error("Buyer history error:", err);
//     res.status(500).json({ success: false, error: "server_error" });
//   }
// });


// // GET /api/purchase/analytics/sales
// router.get("/analytics/sales", async (req, res) => {
//   try {
//     const monthlySales = await Purchase.aggregate([
//       {
//         $group: {
//           _id: {
//             year: { $year: "$createdAt" },
//             month: { $month: "$createdAt" },
//           },
//           totalSales: { $sum: 1 },
//           revenue: { $sum: "$pricePaid" },
//         },
//       },
//       { $sort: { "_id.year": 1, "_id.month": 1 } },
//     ]);

//     res.json({ success: true, monthlySales });
//   } catch (err) {
//     res.status(500).json({ success: false });
//   }
// });


// module.exports = router;












// routes/purchaseRoutes.js
const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Razorpay = require("../utils/razorpay");
const Prompt = require("../models/Prompt");
const Purchase = require("../models/Purchase");
const Cart = require("../models/Cart");
const Category = require("../models/Category");
const User = require("../models/User");
const Wallet = require("../models/Wallet");
const PlatformWallet = require("../models/PlatformWallet");
const BankAccount = require("../models/BankAccount");
const { requireAuth, blockIfSuspended, blockOrgTeamMemberPurchase } = require("../utils/auth");
const { requireAdmin } = require("../middleware/requireAdmin");
// What turns a signed Razorpay callback into proof that THIS listing was paid
// for by THIS buyer. Shared with cartRoute.js so both checkouts cannot drift.
const {
  PaymentRejected,
  BUYER_MESSAGES,
  readPaymentFields,
  resolvePaidOrder,
  assertOrderUnused,
} = require("../utils/paymentIntegrity");
const { splitPromptSale } = require("../utils/commission");
const { EXCLUSIVE_HOLD_MINUTES, EXCLUSIVE_HOLD_MS } = require("../config/exclusiveHold");
const { promptUnavailableReason } = require("../utils/promptVisibility");
const ledger = require("../utils/ledger");
const { logActivity } = require("../utils/activityLogger");
const path = require("path");
const fs = require("fs");
const { embedWatermark, extractWatermark } = require("../utils/nvisibleWatermark");
const { generateInvoicePDF } = require("../services/invoice.service");
const {
  fetchPaymentDetails,
  invoiceDetailRows,
} = require("../services/paymentDetails.service");
const { sendInvoiceEmail } = require("../services/email.service");
const { sendPromptSoldEmail } = require("../services/creatorEmail.service");
const {
  reserveCreditForOrder,
  bindCreditToOrder,
  consumeReservedCredit,
  reserveBuyerDiscount,
  consumeBuyerDiscount,
} = require("../services/referral.service");
const { sendRefundRequestReceivedEmail } = require("../services/buyerEmail.service");
const { alertRefundRequested } = require("../services/adminAlertEmail.service");
const multer = require("multer");
const uploadToAzure = require("../utils/uploadToAzure");
const RefundRequest = require("../models/RefundRequest");
const Notification = require("../models/Notification");
const { notifyAdmins } = require("../utils/notifyAdmins");

// Route plumbing lives in utils/routePayouts so the cart flow uses the exact
// same rules — a seller must be paid once, by one path, for the same window,
// whichever checkout they were bought through.
const {
  REFUND_WINDOW_HOURS,
  getSellerLinkedAccountId,
  fetchTransfersForPayment,
  transferOnHoldUntil,
} = require("../utils/routePayouts");

// GET /api/purchase/seller-payout-status/:promptId
// Buyer-facing check — lets the frontend disable "Buy Now" before the buyer
// even attempts checkout, instead of failing later.
router.get("/seller-payout-status/:promptId", async (req, res) => {
  try {
    const { promptId } = req.params;

    const prompt = await Prompt.findById(promptId).select("userId");
    if (!prompt) {
      return res.status(404).json({ success: false, error: "prompt_not_found" });
    }

    const linkedAccountId = await getSellerLinkedAccountId(prompt.userId);

    return res.json({
      success: true,
      hasPayoutSetup: Boolean(linkedAccountId),
    });
  } catch (err) {
    console.error("seller-payout-status error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/purchase/create-order/:promptId
// KYC is only needed by SELLERS (for payouts), not buyers — so purchasing no
// longer requires requireKycVerified.
router.post("/create-order/:promptId", requireAuth, blockIfSuspended, blockOrgTeamMemberPurchase, async (req, res) => {
  try {
    const { promptId } = req.params;
    if (!mongoose.isValidObjectId(promptId)) {
      return res.status(400).json({ success: false, error: "invalid_prompt_id" });
    }

    const prompt = await Prompt.findById(promptId);
    if (!prompt) {
      return res.status(404).json({
        success: false,
        error: "prompt_not_found",
      });
    }

    // Same rule as the cart: a seller cannot buy their own listing.
    if (String(prompt.userId) === String(req.user._id)) {
      return res.status(400).json({ success: false, error: "cannot_buy_own_prompt" });
    }

    /* Is this listing allowed to be sold at all?

       Nothing here asked that before. This route looked up the prompt by id and
       went straight to the seller checks, so `deleted`, `flagged` and — the one
       that mattered — mediaValidation were never consulted on the money path.
       A seller whose upload had been flagged by the media check could send the
       product link to someone directly and be paid for it, while the same
       listing was hidden from the marketplace and sitting in the admin review
       queue. The hidden listing was hidden from browsing only, not from buying.

       404 for a deleted/missing product (nothing to say about it), 403 for one
       that exists but isn't sellable, with the reason — the client shows
       `message` verbatim. */
    const blocked = promptUnavailableReason(prompt);
    if (blocked) {
      return res
        .status(blocked.error === "prompt_not_found" ? 404 : 403)
        .json({ success: false, ...blocked });
    }

    if (prompt.exclusive && prompt.sold) {
      return res.status(400).json({
        success: false,
        error: "prompt_already_sold",
      });
    }

    const seller = await User.findById(prompt.userId).select("sellerStatus isDeleted");
    if (!seller || seller.isDeleted || seller.sellerStatus === "SUSPENDED") {
      return res.status(403).json({
        success: false,
        error: "seller_suspended",
      });
    }

    const split = splitPromptSale(prompt);

    const shortReceipt = `tokun_p${prompt._id
      .toString()
      .slice(-6)}u${req.user._id.toString().slice(-6)}`;

    // If the seller has a registered Route Linked Account, attach a transfer
    // for their share (list price, net of Tokun's seller-side commission).
    // Sellers without one yet fall back to the existing Wallet-ledger path.
    const linkedAccountId = await getSellerLinkedAccountId(prompt.userId);

    /* An activated linked account is now required to buy ANY prompt.

       It used to be gated on prompt.requiresSellerVerification, which defaults
       to false and is only set true on new uploads — so every legacy listing
       could still be bought from a seller who had never onboarded, and their
       share went to the internal Wallet instead. That fallback is gone: all
       payouts are Route transfers, so a seller with no linked account has
       nowhere for the money to land. */
    if (!linkedAccountId) {
      return res.status(403).json({
        success: false,
        error: "seller_not_verified",
        message:
          "This seller hasn't finished their payout setup yet, so their listings can't be bought right now.",
      });
    }

    const orderPayload = {
      // Filled in below, once both referral rewards have been settled — they
      // both come out of Tokun's cut and the buyer's discount depends on how
      // much of it the seller's waiver already used.
      amount: 0,
      currency: "INR",
      receipt: shortReceipt,
      notes: {
        project: "Tokun",
        kind: "PROMPT_PURCHASE",
        promptId: String(prompt._id),
        userId: String(req.user._id),
      },
    };

    /* Refer & Earn: does this seller's next sale carry no Tokun commission?
       Decided HERE because here is where the money is actually divided — the
       transfer amount below is what Razorpay pays them, and it is fixed before
       the buyer has paid. Reserving the credit at the same moment stops a
       second checkout on the same seller spending it twice; an abandoned
       checkout releases it again on a timer (see cron/referralSettlement.js). */
    let referralCredit = null;
    let sellerReceives = split.sellerNet;

    try {
      referralCredit = await reserveCreditForOrder({
        sellerId: prompt.userId,
        listPrice: split.listPrice,
      });

      if (referralCredit) {
        /* Capped, so one referral can't cost more than fifty. Above the cap the
           seller still keeps their normal net plus the capped amount. */
        const waived = Math.min(split.sellerFee, referralCredit.maxAmount);
        sellerReceives = +(split.sellerNet + waived).toFixed(2);
      }
    } catch (creditErr) {
      // A referral perk must never block a sale. Falls through at the normal split.
      console.error("Referral credit lookup failed (sale unaffected):", creditErr.message);
      referralCredit = null;
      sellerReceives = split.sellerNet;
    }

    /* THEN the buyer's welcome discount, if this buyer was invited by someone.

       Order matters: both rewards are paid out of the same pot — Tokun's cut on
       this one sale — and the seller's waiver is settled first, so what's left
       is the true ceiling for the buyer's discount. Reversed, the two could
       between them hand out more than Tokun ever took, the transfer would come
       out larger than the payment, and Razorpay would reject the order. */
    let buyerDiscount = 0;
    let buyerDiscountCredit = null;

    try {
      const held = await reserveBuyerDiscount({
        buyerId: req.user._id,
        buyerPays: split.buyerPays,
        tokunCut: +(split.platformCut - (sellerReceives - split.sellerNet)).toFixed(2),
      });

      if (held) {
        buyerDiscount = held.discount;
        buyerDiscountCredit = held.credit;
      }
    } catch (discountErr) {
      console.error("Buyer discount lookup failed (sale unaffected):", discountErr.message);
    }

    const buyerPays = +(split.buyerPays - buyerDiscount).toFixed(2);
    orderPayload.amount = Math.round(buyerPays * 100);

    if (buyerDiscount > 0) {
      orderPayload.notes.buyerDiscount = String(buyerDiscount);
    }

    if (linkedAccountId) {
      orderPayload.transfers = [
        {
          account: linkedAccountId,
          amount: Math.round(sellerReceives * 100),
          currency: "INR",
          on_hold: 1,
          on_hold_until: transferOnHoldUntil(),
        },
      ];
    }

    /* Carried on the order so /verify knows this sale was commission-free
       without having to re-derive it — and so a support query can see it on
       the Razorpay dashboard. */
    if (referralCredit) {
      orderPayload.notes.referralCreditId = String(referralCredit._id);
      orderPayload.notes.commissionWaived = String(+(sellerReceives - split.sellerNet).toFixed(2));
    }

    /* ── HOLD AN EXCLUSIVE LISTING BEFORE CHECKOUT OPENS ────────────────────
     *
     * The `exclusive && sold` check near the top of this handler is a read, and
     * `sold` is not set until /verify — after the buyer has paid. So two people
     * opening this listing together both passed that check, both were given a
     * Razorpay order, and both paid for a thing only one of them could own.
     * Measured against a real MongoDB: two Purchase rows, one listing.
     *
     * Whoever gets here first now holds the listing, and the second is turned
     * away BEFORE Razorpay opens — no money taken, nothing to refund, which is
     * the whole point of doing this here rather than at /verify.
     *
     * The hold LAPSES rather than locks. Abandoning checkout must not take a
     * listing off sale for good, so after EXCLUSIVE_HOLD_MS anyone may take it.
     * Re-entering your own checkout renews your hold rather than being refused
     * by it — that is the `reservedBy` arm of the $or.
     *
     * This is not the only guard. A buyer whose hold lapsed while they were on
     * Razorpay can still pay, so /verify claims the listing atomically too and
     * refunds anyone who lost it in between. This one keeps that case rare;
     * that one keeps it correct. */
    if (prompt.exclusive) {
      const now = new Date();
      const held = await Prompt.findOneAndUpdate(
        {
          _id: prompt._id,
          exclusive: true,
          sold: false,
          $or: [
            { reservedUntil: null },
            { reservedUntil: { $lte: now } },
            { reservedBy: req.user._id },
          ],
        },
        { $set: { reservedBy: req.user._id, reservedUntil: new Date(now.getTime() + EXCLUSIVE_HOLD_MS) } },
        { new: true }
      );

      if (!held) {
        /* Someone else is mid-checkout, or finished one. Told apart so the
           buyer knows whether to wait or to stop waiting. */
        const current = await Prompt.findById(prompt._id).select("sold").lean();
        return res.status(409).json({
          success: false,
          error: current?.sold ? "prompt_already_sold" : "prompt_reserved",
          message: current?.sold
            ? "This one-of-a-kind product has just been bought by someone else."
            : `Someone else is checking out this one-of-a-kind product right now. If they don't complete it, it comes back within ${EXCLUSIVE_HOLD_MINUTES} minutes.`,
        });
      }
    }

    let order;
    try {
      order = await Razorpay.orders.create(orderPayload);
    } catch (orderErr) {
      /* No checkout, so the hold has nothing to protect — give the listing
         straight back instead of making the next buyer wait it out. Scoped to
         our own hold so it cannot release one taken since. */
      if (prompt.exclusive) {
        await Prompt.updateOne(
          { _id: prompt._id, reservedBy: req.user._id, sold: false },
          { $set: { reservedBy: null, reservedUntil: null } }
        ).catch((releaseErr) =>
          console.error("create-order: could not release the exclusive hold:", releaseErr?.message)
        );
      }
      throw orderErr;
    }

    /* Bind the held credit to the order that actually exists, so /verify can
       match it exactly rather than guessing from "this seller has something
       reserved" — see the note on reservedForOrderId. */
    if (referralCredit) {
      await bindCreditToOrder(referralCredit._id, order.id).catch((e) =>
        console.error("Referral credit bind failed:", e.message)
      );
    }
    if (buyerDiscountCredit) {
      await bindCreditToOrder(buyerDiscountCredit._id, order.id).catch((e) =>
        console.error("Buyer discount bind failed:", e.message)
      );
    }

    return res.json({
      success: true,
      order,
      // The key_id this order was actually created under. Checkout must be
      // opened with the SAME key or Razorpay rejects the preferences call with
      // 401 — which is exactly what happened when the backend moved to a new key
      // pair and the frontend build was still baked with the old one. Sending it
      // alongside the order makes the two impossible to drift apart.
      // key_id is public by design; the secret never leaves the server.
      keyId: process.env.RAZORPAY_KEY_ID,
      prompt: {
        id: prompt._id,
        title: prompt.title,
        price: prompt.price,
        tokun_price: prompt.tokun_price,
      },
      // The buyer's side of the split, so the checkout screen can show what the
      // platform fee actually is instead of the amount appearing out of nowhere
      // when Razorpay opens.
      pricing: {
        listPrice: split.listPrice,
        platformFee: split.buyerFee,
        total: split.buyerPays,
      },
    });
  } catch (err) {
    // Razorpay's own rejection reason, logged in full. A bare "server_error"
    // told us nothing: the same 500 covers a bad transfer amount, a linked
    // account that belongs to a different Razorpay account than the configured
    // keys, and a genuine crash — and on a hosted environment there's no way to
    // tell them apart without this.
    const rzp = err?.error || err?.response?.error || null;
    console.error("Razorpay create order error:", {
      message: err?.message,
      razorpayCode: rzp?.code,
      razorpayDescription: rzp?.description,
      razorpayField: rzp?.field,
      razorpayReason: rzp?.reason,
      statusCode: err?.statusCode,
    });

    // A Razorpay rejection is a 502 (upstream said no), not a 500 (we broke) —
    // and the description is safe to return: it names the offending field, not
    // any credential.
    if (rzp?.description) {
      return res.status(502).json({
        success: false,
        error: "razorpay_order_failed",
        message: rzp.description,
        field: rzp.field || null,
      });
    }

    return res.status(500).json({
      success: false,
      error: "server_error",
    });
  }
});


// POST /api/purchase/verify/:promptId
router.post("/verify/:promptId", requireAuth, blockIfSuspended, blockOrgTeamMemberPurchase, async (req, res) => {
  try {
    const { promptId } = req.params;

    /* Accepts camelCase, Razorpay's own snake_case, and the bare
       orderId/paymentId/signature triple — see readPaymentFields.

       `pricePaid` also arrives in this body and is deliberately not read. It
       used to be destructured here and reached four places in
       settleAfterPurchase — the payment ledger row, the invoice email, the
       seller's sale email and the activity log — even though the Purchase row
       itself already ignored it in favour of the order's own amount. So a
       caller could name the figure that appeared on an invoice and in the
       books while the stored record said something else. All four now read
       `chargedToBuyer`, which is what purchase.pricePaid is written from. */
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      readPaymentFields(req.body);

    const prompt = await Prompt.findById(promptId);

    if (!prompt) {
      return res.status(404).json({
        success: false,
        error: "prompt_not_found",
      });
    }

    const seller = await User.findById(prompt.userId).select("sellerStatus isDeleted");
    if (!seller || seller.isDeleted || seller.sellerStatus === "SUSPENDED") {
      return res.status(403).json({
        success: false,
        error: "seller_suspended",
      });
    }

    if (prompt.exclusive && prompt.sold) {
      return res.status(400).json({
        success: false,
        error: "prompt_already_sold",
      });
    }

    /* The signature ALONE used to be the whole check here, and a signature is
       not a receipt for a particular listing — it stays valid for any promptId
       this endpoint is called with. See utils/paymentIntegrity.js for the
       replay that bought the catalogue for ₹10; this resolves the callback
       into the paid order it is actually for and refuses anything else.
       `order` is authoritative from here on: status paid, notes.userId is this
       buyer, notes.promptId is this listing. */
    let orderAmountPaid = 0;
    try {
      await assertOrderUnused(razorpayOrderId);
      ({ amountPaid: orderAmountPaid } = await resolvePaidOrder({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        buyerId: req.user._id,
        kind: "PROMPT_PURCHASE",
        promptId,
      }));
    } catch (rejected) {
      if (rejected instanceof PaymentRejected) {
        console.warn(
          `verify rejected (${rejected.code}) buyer=${req.user._id} prompt=${promptId} order=${razorpayOrderId}`
        );
        return res.status(rejected.status).json({
          success: false,
          error: rejected.code,
          message: rejected.buyerMessage,
        });
      }
      throw rejected;
    }

    // Check if buyer already purchased this prompt
    const alreadyPurchased = await Purchase.findOne({
      buyer: req.user._id,
      prompt: promptId,
    });

    if (alreadyPurchased) {
      return res.status(400).json({
        success: false,
        error: "already_purchased",
      });
    }

    // Tokun's cut is charged on both sides: added on top of the list price for
    // the buyer, taken off the top of the seller's payout. platformCommission is
    // the total of the two — and the refund path recovers
    // `pricePaid − platformCommission` from the seller, which is exactly
    // split.sellerNet, so the reversal stays symmetric with what was paid out.
    const split = splitPromptSale(prompt);

    /* Refer & Earn: was this sale built commission-free?

       The credit was reserved and bound to this exact order at create-order
       time, and the Razorpay transfer already carries the larger amount. All
       that happens here is recording the same numbers Razorpay used — which
       MATTERS, because the refund path recovers `pricePaid − platformCommission`
       from the seller. Record the normal commission on a sale where they were
       paid the full list price and a refund would claw back money they were
       never given. */
    const waivedCredit = await CommissionRebate.findOne({
      userId: prompt.userId,
      status: "RESERVED",
      reservedForOrderId: String(razorpayOrderId || ""),
    }).lean();

    const commissionWaived = waivedCredit
      ? Math.min(split.sellerFee, waivedCredit.maxAmount)
      : 0;

    /* And the buyer's side — read off the ORDER, not off the credit.

       This used to look up the reserved welcome discount and subtract its
       amount. When that lookup came back empty the discount silently became
       zero, and the sale was recorded at the full price while the card had been
       charged the discounted one: a ₹1,030 purchase paid at ₹978.50 went into
       the books as ₹1,030, which is what "My Products" then showed, and what a
       refund would have paid back.

       And it CAN come back empty for reasons that have nothing to do with the
       buyer: the reservation is released if the checkout looks abandoned, and
       bindCreditToOrder's failure is caught and logged rather than raised. The
       credit row is a record of a decision, not the decision itself.

       The order is. Razorpay was handed the discounted amount at create-order
       time and that is what it charged, so the order's own figure is the one
       that cannot disagree with the card. (Read from the order rather than from
       the request body, where `pricePaid` also arrives — a client-named price
       decides what a refund pays out.)

       No second fetch: resolvePaidOrder above already returned this, and it
       fetched the order because it HAD to in order to check the binding. What
       used to be a best-effort read with a silent fallback is now a value the
       request cannot get this far without. */
    let chargedToBuyer = orderAmountPaid > 0 ? orderAmountPaid : null;

    /* Falling back to the credit lookup, which is what this did all along, and
       then to the undiscounted split. A sale must not fail to record because
       Razorpay's API blinked — but the fallback is now the exception. */
    if (chargedToBuyer == null) {
      const buyerCredit = await CommissionRebate.findOne({
        userId: req.user._id,
        kind: "buyer_discount",
        status: { $in: ["RESERVED", "USED"] },
        reservedForOrderId: String(razorpayOrderId || ""),
      }).lean();

      chargedToBuyer = +(split.buyerPays - Number(buyerCredit?.amountPaid || 0)).toFixed(2);
    }

    const buyerDiscount = +Math.max(0, split.buyerPays - chargedToBuyer).toFixed(2);

    const sellerNet = +(split.sellerNet + commissionWaived).toFixed(2);
    /* Kept as (what the buyer paid − what the seller got), the same identity
       splitPromptSale maintains. Deriving it any other way breaks refunds:
       the refund path recovers `pricePaid − platformCommission` from the
       seller, and that has to come out at exactly what they were transferred. */
    const platformCommission = +(chargedToBuyer - sellerNet).toFixed(2);

    /* ── CLAIM THE EXCLUSIVE LISTING, BEFORE ANY RECORD OF A SALE ───────────
     *
     * create-order holds the listing so a second buyer never reaches payment,
     * and that is where this race is meant to end. This is the backstop for the
     * one case that hold cannot cover: a buyer whose 15 minutes lapsed while
     * they sat on Razorpay, during which someone else took and completed it.
     *
     * It has to come BEFORE the Purchase row, or a buyer who lost the listing
     * still walks away with a purchase record for it.
     *
     * The refund is the part that matters. This buyer has paid for something
     * they cannot be given, so the money goes back here and now rather than
     * through a support ticket: the seller's share of a prompt sale is a Route
     * transfer held for REFUND_WINDOW_HOURS (see transferOnHoldUntil), so
     * reverse_all claws it back cleanly and the buyer is made whole. */
    if (prompt.exclusive) {
      const claimed = await Prompt.findOneAndUpdate(
        { _id: prompt._id, exclusive: true, sold: false },
        { $set: { sold: true, reservedBy: null, reservedUntil: null } },
        { new: true }
      );

      if (!claimed) {
        let refunded = null;
        try {
          refunded = await Razorpay.payments.refund(razorpayPaymentId, {
            notes: {
              reason: "Exclusive product was bought by someone else first",
              promptId: String(prompt._id),
              userId: String(req.user._id),
            },
            reverse_all: 1,
          });
        } catch (refundErr) {
          /* The buyer is owed money and we could not send it. This is the one
             line in this handler that has to be findable in a log at 2am. */
          console.error(
            `REFUND FAILED for lost exclusive race — buyer ${req.user._id} paid for prompt ${prompt._id} (payment ${razorpayPaymentId}) and has NOT been refunded:`,
            refundErr?.message
          );
        }

        return res.status(409).json({
          success: false,
          error: "prompt_already_sold",
          message: refunded
            ? "Someone completed their purchase of this one-of-a-kind product moments before you. Your payment has been refunded in full — it usually reaches your account within 5-7 working days."
            : "Someone completed their purchase of this one-of-a-kind product moments before you. Your refund could not be sent automatically — please contact support with your payment ID and we will return it.",
          razorpayPaymentId,
        });
      }
    }

    /* Create purchase record.
     *
     * Wrapped because the (razorpayOrderId, prompt) index on Purchase is now
     * what actually settles a double verify — see the note on that index. The
     * loser of that race arrives here with a duplicate key, which without this
     * would surface as a 500 reading "E11000 duplicate key" to a buyer whose
     * purchase is, in fact, perfectly fine and already recorded. */
    let purchase;
    try {
      purchase = await Purchase.create({
        buyer: req.user._id,
        prompt: prompt._id,
        /* Server-derived, not the client's `pricePaid` from the request body.
           That value used to be taken on trust, and it decides what a refund
           gives back — a caller could have named their own figure. It is also
           now the discounted amount when a Refer & Earn welcome discount was
           spent, which the client has no way of computing correctly. */
        pricePaid: chargedToBuyer,
        platformCommission,
        // Carried onto the purchase so a refund can tell the non-refundable fee
        // apart from the rest of Tokun's cut.
        platformFee: split.platformFee,
        platformFeeGst: split.platformFeeGst,
        razorpayPaymentId,
        razorpayOrderId,
        paymentStatus: "SUCCESS",
       promptSnapshot: {
          title: prompt.title,
          description: prompt.description,
          promptText: embedWatermark(prompt.promptText, String(req.user._id)), // ← marked
          attachment: prompt.attachment,
          uploadCode: prompt.uploadCode,
          // The complete code record — pasted snippets included, which
          // `uploadCode` never held. See the note on Purchase.promptSnapshot.
          codeAssets: prompt.codeAssets,
          originalPrice: prompt.price,
        },

      });

    } catch (createErr) {
      if (createErr?.code === 11000) {
        /* The same order, verified twice at once. The other request recorded
           the purchase — this buyer owns it, was charged once, and has nothing
           to fix, so this reads as the existing "already redeemed" refusal
           rather than as a failure. */
        console.warn(
          `verify: duplicate purchase blocked by index — buyer=${req.user._id} prompt=${promptId} order=${razorpayOrderId}`
        );
        return res.status(400).json({
          success: false,
          error: "order_already_redeemed",
          message: BUYER_MESSAGES.order_already_redeemed,
        });
      }
      throw createErr;
    }

    /* Sales stats. totalRevenue tracks what the SELLER earned, net of Tokun's
       cut — it's surfaced to the seller as their earnings, so crediting the
       gross list price here would overstate it by the commission.
       `sold` is not set here: the claim above already did it, and only for a
       listing this buyer actually won.

       $inc, not `+= 1` on a loaded document. Two sales of the same prompt in
       the same moment each read salesCount as N and each wrote N+1, so two
       sales counted as one and the seller's revenue was short by a whole sale.
       Measured, not theorised — it is the quietest of these bugs, because the
       money is right and only the number a seller reads is wrong. */
    await Prompt.updateOne(
      { _id: prompt._id },
      { $inc: { salesCount: 1, totalRevenue: sellerNet } }
    );

    // IMPORTANT:
    // Tumhare Prompt model me seller/uploader ka field userId hai.
    // Isliye sellerId = prompt.userId
    const sellerId = prompt.userId;

    if (!sellerId) {
      console.error("seller_id_missing for prompt:", prompt._id);

      return res.status(500).json({
        success: false,
        error: "seller_id_missing",
      });
    }

    // Update buyer's purchasedPrompts
    req.user.purchasedPrompts.push(purchase._id);
    await req.user.save();

    /* ── ANSWER THE BUYER HERE ────────────────────────────────────────────────
       Everything the buyer's ownership depends on is now written: the Purchase
       row, the prompt's sold/stats flags, and the buyer's purchasedPrompts.
       From here on it's bookkeeping and paperwork — a Razorpay transfers
       lookup, ledger rows, the platform wallet, the invoice PDF and an SMTP
       send to Gmail. Those took SECONDS, and the buyer sat on Razorpay's
       spinner for every one of them before the app could react.

       So: reply now, finish the rest after. The work below still runs, still
       logs its own failures, and none of it was ever allowed to fail the
       purchase anyway — the try/catch blocks around it said so already. */
    res.json({
      success: true,
      purchase,
    });

    settleAfterPurchase().catch((bgErr) => {
      // Nothing above this point is at risk — the buyer owns the prompt and
      // has been told so. This is the last line of defence so an unhandled
      // rejection can't take the process down.
      console.error("Post-purchase settlement failed:", bgErr);
    });

    /* Everything the buyer doesn't have to wait for. Declared as a closure over
       the handler's locals rather than a module-level helper so it can't drift
       from the values the purchase was actually recorded with. */
    async function settleAfterPurchase() {
      // If Route already moved the money (order had a transfer attached
      // because the seller was registered at create-order time), don't ALSO
      // credit the Wallet ledger — that would double-pay the seller.
      let routeTransferId = null;
      try {
        const transfersResp = await fetchTransfersForPayment(razorpayPaymentId);
        routeTransferId = transfersResp?.items?.[0]?.id || null;
      } catch (routeErr) {
        // Not fatal — either the seller wasn't on Route yet (no transfer to
        // find) or the lookup failed; the Wallet fallback below still pays
        // the seller correctly either way.
        console.error("Route transfer lookup failed (falling back to Wallet):", routeErr?.message);
      }

      // Ledger row for the payment, tied to our own entities. The webhook records
      // the same payment from Razorpay's side with the gateway fee attached; the
      // natural-key index collapses the two. What only this side knows is WHICH
      // purchase, prompt, buyer and seller the money was for — the webhook
      // payload can't say.
      await ledger.record({
        kind: "PAYMENT",
        direction: "IN",
        purpose: "PROMPT_PURCHASE",
        /* chargedToBuyer, which is what `purchase.pricePaid` was written from.
           This used to be the client's `pricePaid` off the request body — so a
           ledger row, an invoice and two emails could all quote a figure the
           caller named while the Purchase itself stored the server-derived one.
           The four uses below moved for the same reason. */
        amount: ledger.toPaise(chargedToBuyer),
        occurredAt: purchase.purchasedAt || new Date(),
        razorpayPaymentId,
        razorpayOrderId,
        source: "api",
        user: req.user._id,
        counterparty: sellerId,
        purchase: purchase._id,
        prompt: prompt._id,
        meta: {
          listPrice: split.listPrice,
          sellerNet: sellerNet,
          platformCommission,
        },
      });

      if (routeTransferId) {
        purchase.routeTransferId = routeTransferId;
        await purchase.save();

        // The seller's side of the same sale. Recorded here as well as from the
        // transfer.* webhook because a Route transfer attached at order-creation
        // time may never produce an event we see.
        await ledger.record({
          kind: "TRANSFER",
          direction: "OUT",
          purpose: "PROMPT_PURCHASE",
          amount: ledger.toPaise(sellerNet),
          occurredAt: new Date(),
          razorpayTransferId: routeTransferId,
          razorpayPaymentId,
          source: "api",
          user: sellerId,
          counterparty: req.user._id,
          purchase: purchase._id,
          prompt: prompt._id,
          meta: { via: "route" },
        });
      } else {
        /* No transfer id came back from the lookup.

           This is NOT "the seller didn't get paid". A linked account is required
           at order-creation (see the gate above), so the transfer is attached to
           the order and Razorpay executes it at capture regardless of whether
           this lookup succeeded — the only thing missing is our record of which
           transfer id covered it.

           Crediting the Wallet here, which is what used to happen, paid the
           seller a SECOND time whenever this lookup merely failed on a network
           blip. The ledger row below is flagged for reconciliation instead. */
        console.error(
          "Route transfer id not resolved for payment",
          razorpayPaymentId,
          "- purchase",
          String(purchase._id)
        );

        // Still a TRANSFER — Razorpay is moving the money — just one whose id we
        // failed to read. `needsReconciliation` is the flag to grep for when a
        // seller's transfer id is missing from a purchase.
        await ledger.record({
          kind: "TRANSFER",
          direction: "OUT",
          purpose: "PROMPT_PURCHASE",
          amount: ledger.toPaise(sellerNet),
          occurredAt: new Date(),
          razorpayPaymentId,
          source: "api",
          user: sellerId,
          counterparty: req.user._id,
          purchase: purchase._id,
          prompt: prompt._id,
          meta: { via: "route", needsReconciliation: true },
        });
      }

      // Record Tokun's commission cut for this sale (non-fatal — purchase already succeeded)
      try {
        // Earnings, net of the GST charged on the platform fee. That GST goes to
        // gstCollected instead — it's owed to the government, not earned here.
        const gstOnFees = Number(split.platformFeeGst || 0);
        await PlatformWallet.recordCommission(+(platformCommission - gstOnFees).toFixed(2), {
          source: "prompt_purchase",
          refId: purchase._id,
          description: `Commission: "${prompt.title}"`,
        });
        await PlatformWallet.recordGst(gstOnFees, {
          source: "prompt_purchase",
          refId: purchase._id,
          description: `GST on fee: "${prompt.title}"`,
        });
      } catch (revErr) {
        console.error("PlatformWallet commission record failed:", revErr);
      }

      // Buying a prompt directly (Buy Now) left it sitting in the cart, because
      // nothing outside the cart flow ever touched the cart. It would then be
      // charged for again at cart checkout — and the verify step's
      // already-owned guard would skip creating the purchase, so the buyer paid
      // and received nothing. Pulling it out here closes that off at the source.
      try {
        await Cart.updateOne(
          { user: req.user._id },
          { $pull: { items: { prompt: prompt._id } } }
        );
      } catch (cartErr) {
        // Non-fatal: the purchase is done and owned. GET /api/cart filters
        // already-purchased items anyway, so a failure here is cosmetic.
        console.error("Cart cleanup after purchase failed:", cartErr?.message);
      }

      /* -------------------- INVOICE (safe — purchase already saved) -------------------- */
      try {
        const invoiceNo = `INV-${purchase._id}`;
        const date = new Date(purchase.createdAt || Date.now()).toLocaleDateString("en-GB");

        // Mirrors generateInvoicePDF's own maths so the email body matches the
        // attached PDF exactly. GST is off in both — see the note in
        // services/invoice.service.js.
        const subtotal = Number(chargedToBuyer || 0);
        // const gst = +(subtotal * 0.18).toFixed(2);
        const gst = 0;
        const total = +subtotal.toFixed(2);
        const items = [
          {
            title: prompt.title,
            price: subtotal,
          },
        ];

        const logoPath = path.join(__dirname, "../assets/icons/Tokun.png");
        const logoBase64 = fs.existsSync(logoPath)
          ? `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`
          : "";

        /* Same block the service and hire invoices carry — see the note at
           the equivalent call site in routes/hire.routes.js. A prompt purchase
           is the one people are most likely to query against a card statement,
           because it is small and there are many of them. */
        const payment = await fetchPaymentDetails(purchase.razorpayPaymentId);
        const details = invoiceDetailRows({
          payment,
          orderId: String(purchase._id),
          orderKind: "prompt",
          projectTitle: prompt.title || "Product",
          currencyAmount: `${payment.currency || "INR"} ${subtotal.toFixed(2)}`,
          purchasedAt: purchase.purchasedAt || purchase.createdAt,
        });

        const pdfBuffer = await generateInvoicePDF({
          logo: logoBase64,
          date,
          invoiceNo,
          buyerName: req.user.name || "Customer",
          buyerEmail: req.user.email || "",
          items,
          // Instant delivery and a 24-hour refund window — a very different
          // thing from the held-payment service and hire invoices.
          kind: "prompt",
          details,
        });

        if (req.user.email) {
          await sendInvoiceEmail({
            to: req.user.email,
            buyerName: req.user.name || "Customer",
            buyerEmail: req.user.email,
            items,
            invoiceNo,
            date,
            subtotal,
            gst,
            total,
            pdfBuffer,
            kind: "prompt",
            details,
          });
        }
      } catch (invoiceErr) {
        // Invoice fail hone pe bhi purchase success hi return karo
        console.error("⚠️ Prompt invoice/email failed (purchase still success):", invoiceErr.message);
      }

      /* Close out the Refer & Earn credit. Nothing to pay here — Razorpay
         already sent the seller the larger amount — this just marks the credit
         spent and tells them why the payout was bigger than usual. */
      if (commissionWaived > 0) {
        try {
          await consumeReservedCredit({
            sellerId: prompt.userId,
            razorpayOrderId,
            purchaseId: purchase._id,
            amountWaived: commissionWaived,
            promptTitle: prompt.title,
          });
        } catch (creditErr) {
          console.error("Referral credit consume failed (sale unaffected):", creditErr.message);
        }
      }

      /* And the buyer's welcome discount, if one was spent. Nothing to move —
         Razorpay already charged the reduced amount. */
      if (buyerDiscount > 0) {
        try {
          await consumeBuyerDiscount({
            buyerId: req.user._id,
            razorpayOrderId,
            purchaseId: purchase._id,
            discount: buyerDiscount,
          });
        } catch (discountErr) {
          console.error("Buyer discount consume failed (sale unaffected):", discountErr.message);
        }
      }

      /* -------------------- THE SELLER'S SIDE OF THE SAME SALE --------------
         The buyer has had an invoice since day one. The seller — whose money
         this is — got a notification badge and nothing else, so a creator could
         make a sale on Monday and not find out until they next opened the
         dashboard. Itemised the way their earnings page is, because "you sold
         something" without "and this is what you'll be paid" is the half
         creators actually write in asking about. */
      try {
        const seller = await User.findById(sellerId).select("name email");
        if (seller?.email) {
          await sendPromptSoldEmail({
            to: seller.email,
            sellerName: seller.name,
            productTitle: prompt.title,
            buyerName: req.user.name,
            salePrice: chargedToBuyer,
            platformCut: platformCommission,
            netEarning: split.sellerNet,
            soldAt: purchase.purchasedAt,
            orderId: String(purchase._id),
          });
        }
      } catch (sellerMailErr) {
        console.error(
          "⚠️ Seller sale email failed (the sale itself is unaffected):",
          sellerMailErr.message
        );
      }

      // Log activity
      await logActivity({
        type: "PRODUCT_PURCHASED",
        title: "Product purchased",
        description: `${req.user.name} bought "${prompt.title}"`,
        actorId: req.user._id,
        actorName: req.user.name,
        targetId: prompt._id,
        targetType: "Prompt",
        targetName: prompt.title,
        meta: {
          price: chargedToBuyer,
          promptId: String(prompt._id),
          razorpayPaymentId,
        },
      });
    } // ── end settleAfterPurchase ──
  } catch (err) {
    console.error("Verify purchase error:", err);

    /* The response may already have gone out — everything after res.json() is
       background work. Trying to send a second one throws
       ERR_HTTP_HEADERS_SENT and buries the real error. */
    if (res.headersSent) return;

    return res.status(500).json({
      success: false,
      error: "server_error",
      message: err.message,
    });
  }
});


// GET /api/purchase/history
router.get("/history", requireAuth, async (req, res) => {
  try {
    const purchases = await Purchase.find({ buyer: req.user._id })
      .sort({ purchasedAt: -1 })
      /* categories, and their names.

         Only "title free price deleted" came back, so every purchased product
         reached My Products with no category at all and rendered the "General"
         fallback — on every card, whatever the seller had actually filed it
         under. The nested populate is the part that matters: without it
         `categories` is a list of ObjectIds, which resolves to no name just as
         surely as an empty list did. */
      .populate({
        /* codeMeta, so My Products can badge a purchase that ships code and
           the details panel knows to render its code section at all. The
           SUMMARY only — file names, languages, a teaser. The code itself is
           `codeAssets`, which this list deliberately never carries (see the
           strip below) and GET /api/prompt/:id/code serves one product at a
           time instead. */
        path: "prompt",
        select: "title free price deleted categories exclusive sold codeMeta",
        populate: { path: "categories", select: "name" },
      })
      .select("-promptSnapshot.codeAssets")
      .lean();

    /* When each purchase stops being refundable, computed here rather than in
       the browser.

       The 24-hour window is enforced by POST /:purchaseId/refund-request from
       REFUND_WINDOW_HOURS, which is env-configurable. A client that hardcodes
       "24" to decide whether to show the button will disagree with the server
       the moment that value changes — offering a refund the API then refuses,
       or hiding one it would have accepted. Sending the deadline means the UI
       can only ever show what the server will actually honour. */
    const windowMs = REFUND_WINDOW_HOURS * 3600 * 1000;
    const decorated = purchases.map((p) => {
      const purchasedAt = new Date(p.purchasedAt || p.createdAt).getTime();
      const eligibleUntil = Number.isFinite(purchasedAt) ? purchasedAt + windowMs : null;

      return {
        ...p,
        refundEligibleUntil: eligibleUntil ? new Date(eligibleUntil).toISOString() : null,
        // Free prompts were never charged, and a purchase already in a refund
        // flow can't start a second one — both are refusals the server makes
        // anyway, so the flag matches the API exactly.
        refundEligible:
          !!eligibleUntil &&
          Date.now() < eligibleUntil &&
          (p.refundStatus || "NONE") === "NONE" &&
          Number(p.pricePaid || 0) > 0,
      };
    });

    return res.json({
      success: true,
      purchases: decorated,
      refundWindowHours: REFUND_WINDOW_HOURS,
    });
  } catch (err) {
    console.error("Buyer history error:", err);

    return res.status(500).json({
      success: false,
      error: "server_error",
    });
  }
});


/* The local copy of this that used to live here is gone — see
   middleware/requireAdmin.js, imported at the top of this file. Identical
   behaviour; the point of centralising it is that a local definition is what
   let userAdminRoutes.js ship a pass-through stub that read as a real gate. */

// GET /api/purchase/admin/user/:userId
// Itemized "bought" list for ANY user, for the admin user-profile view.
// Keyed by the :userId param (unlike /history which is the logged-in buyer),
// so it's admin-gated. Powers the "Purchased Prompts" section of a user's
// admin profile — the counts/totals already come from GET /api/seller/:id.
router.get("/admin/user/:userId", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, error: "invalid_user_id" });
    }

    const purchases = await Purchase.find({
      buyer: userId,
      paymentStatus: { $ne: "FAILED" },
    })
      .sort({ purchasedAt: -1 })
      .populate("prompt", "title price free deleted")
      .lean();

    // Fall back to the snapshot title so prompts deleted after purchase still
    // show up (that's exactly the kind of thing an admin wants to see).
    const items = purchases.map((p) => ({
      id: String(p._id),
      promptId: String(p.prompt?._id || p.prompt || ""),
      title: p.prompt?.title || p.promptSnapshot?.title || "Untitled Prompt",
      pricePaid: Number(p.pricePaid || 0),
      paymentStatus: p.paymentStatus,
      refundStatus: p.refundStatus,
      purchasedAt: p.purchasedAt || p.createdAt,
      deleted: !!p.prompt?.deleted,
    }));

    const totalSpent = items
      .filter((i) => i.paymentStatus === "SUCCESS")
      .reduce((sum, i) => sum + i.pricePaid, 0);

    return res.json({
      success: true,
      count: items.length,
      totalSpent,
      purchases: items,
    });
  } catch (err) {
    console.error("GET /api/purchase/admin/user/:userId error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/purchase/:purchaseId/refund-request
// Buyer files a refund request with a reason, within REFUND_WINDOW_HOURS of
// the purchase. Admin reviews it separately (server/routes/adminRefunds.js).
/* Evidence the buyer attaches to a refund request — normally a screenshot of
   the output they actually got. Memory storage because the file goes straight
   to Azure Blob and is never written to this box's disk; capped at 5 files of
   5 MB so a refund form can't be used to push large uploads. */
const refundUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },

  /* This was the second of the two upload routes with no fileFilter at all —
     the other was the listing attachment in routes/promptRoutes.js. Nothing
     downstream looked at the mimetype either: whatever multer buffered went
     straight to uploadToAzure and its URL was stored on the RefundRequest, so
     an .html or .svg attached here became a file served from our own Blob
     container and opened by an admin from the refund queue.

     Images only, matching the `accept="image/*"` on both refund pickers
     (frontend/src/pages/self-dash.tsx, components/PromptHistory.tsx) — the
     admin queue renders these as <img>, so a video was never viewable here
     even though listings allow them.

     Still the CLIENT'S declared mimetype and therefore spoofable. It is a
     cheap reject at the stream boundary, not proof of content; the value is
     that a rejected file costs neither the RAM to buffer nor the Blob write. */
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || "").toLowerCase();

    /* SVG is excluded even though it is an image/* type. A screenshot is never
       an SVG, and an SVG is a document that can carry script — AdminRefundsPage
       links each attachment with target="_blank", so opening one would run it
       on the Blob container's own origin. */
    const isSvg = mime.startsWith("image/svg");

    if (!isSvg && mime.startsWith("image/")) return cb(null, true);

    /* A real multer.MulterError, not a plain object carrying a `code` —
       index.js branches on `err instanceof multer.MulterError` and anything
       else falls through to the 500 branch instead of a 400 the buyer can
       act on. The trailing period matters too: that handler only passes a
       message through when it reads like a sentence. */
    const err = new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname);
    err.message = "Only image files can be attached to a refund request.";
    return cb(err);
  },
});

router.post("/:purchaseId/refund-request", requireAuth, refundUpload.array("attachments", 5), async (req, res) => {
  try {
    const { purchaseId } = req.params;
    /* Two separate fields now: `reason` is what the buyer ticked, `description`
       is what they typed. They used to arrive concatenated, which meant the
       admin queue could not tell a standard complaint from a free-text note and
       nothing could be counted per reason. */
    const reason = String(req.body?.reason || "").trim();
    const description = String(req.body?.description || "").trim();

    /* Either one alone is a complete request — a buyer who only writes a
       sentence has still given a reason, so `description` is promoted rather
       than rejected. Without this, a note-only request would 400. */
    const effectiveReason = reason || description;
    if (!effectiveReason) {
      return res.status(400).json({ success: false, error: "reason_required" });
    }

    if (!mongoose.isValidObjectId(purchaseId)) {
      return res.status(400).json({ success: false, error: "invalid_purchase_id" });
    }

    const purchase = await Purchase.findOne({ _id: purchaseId, buyer: req.user._id }).populate(
      "prompt",
      "title userId"
    );

    if (!purchase) {
      return res.status(404).json({ success: false, error: "purchase_not_found" });
    }

    /* Only a completed, paid purchase has money to give back. Free and
       unpaid purchases used to be accepted here and only failed at admin
       approval, after filling the queue and emailing the team. */
    const refundable = +Math.max(
      0,
      Number(purchase.pricePaid || 0) - Number(purchase.platformFee || 0) - Number(purchase.platformFeeGst || 0)
    ).toFixed(2);
    if (purchase.paymentStatus !== "SUCCESS" || refundable <= 0) {
      return res.status(400).json({ success: false, error: "not_refundable" });
    }

    if (purchase.refundStatus !== "NONE") {
      return res.status(400).json({ success: false, error: "refund_already_" + purchase.refundStatus.toLowerCase() });
    }

    const purchasedAt = new Date(purchase.purchasedAt || purchase.createdAt).getTime();
    const windowMs = REFUND_WINDOW_HOURS * 3600 * 1000;
    if (Date.now() - purchasedAt > windowMs) {
      return res.status(400).json({ success: false, error: "refund_window_expired" });
    }

    if (!purchase.prompt || !purchase.prompt.userId) {
      return res.status(400).json({ success: false, error: "seller_missing" });
    }

    /* Uploaded after every validation above has passed, so a request that was
       going to be rejected anyway (wrong buyer, window expired, already
       requested) never costs a Blob write.

       Failures here are swallowed deliberately: the refund request itself is
       what the buyer came to file, and losing it because a screenshot upload
       failed would be a far worse outcome than recording it without images. */
    /* Claim the purchase before anything is written. The status check above is
       a read, and five requests sent at once all passed it and created five
       approvable RefundRequests for one payment. Only the request that flips
       NONE → REQUESTED here goes on. */
    const claimed = await Purchase.updateOne(
      { _id: purchase._id, buyer: req.user._id, refundStatus: "NONE" },
      { $set: { refundStatus: "REQUESTED" } }
    );
    if (claimed.modifiedCount === 0) {
      return res.status(400).json({ success: false, error: "refund_already_requested" });
    }

    let attachments = [];
    if (req.files?.length) {
      try {
        attachments = await Promise.all(
          req.files.map((f) => uploadToAzure(f.buffer, f.originalname, "refund-attachments"))
        );
      } catch (uploadErr) {
        console.error("Refund attachment upload failed:", uploadErr?.message);
      }
    }

    let refundRequest;
    try {
    refundRequest = await RefundRequest.create({
      purchase: purchase._id,
      buyer: req.user._id,
      seller: purchase.prompt.userId,
      prompt: purchase.prompt._id,
      // effectiveReason, not reason: a note-only request stores that note here
      // too, so `reason` is never empty and the admin row always has something
      // to show even when nothing was ticked.
      reason: effectiveReason,
      description,
      attachments,
      /* What can actually come back — NOT what the buyer paid.

         Tokun's platform fee and the GST on it are non-refundable: they paid for
         running the transaction, which happened whether or not the buyer kept
         the product. So on a ₹2,060 purchase (₹2,000 listing + ₹60 fee) the
         refund is ₹2,000.

         This used to store `pricePaid`, and the approval route capped it to the
         refundable figure on its way to Razorpay — so the money moved was always
         right, but every screen reading this field quoted the uncapped number.
         The admin's confirm box asked "refund ₹2,060?" and then sent ₹2,000, and
         the buyer's My Refunds page promised them the same ₹2,060. Storing the
         real figure here means one number, decided once, shown everywhere.

         Both fees are 0 on purchases made before they existed, so those still
         refund in full, exactly as they were sold. */
      refundAmount: refundable,
    });
    } catch (createErr) {
      // Give the claim back so the buyer can try again.
      await Purchase.updateOne({ _id: purchase._id, refundStatus: "REQUESTED" }, { $set: { refundStatus: "NONE" } });
      throw createErr;
    }

    await notifyAdmins({
      type: "ADMIN_REFUND_REQUESTED",
      promptId: purchase.prompt._id,
      message: `Refund requested for "${purchase.prompt.title}" by ${req.user.name || req.user.email}: ${effectiveReason}`,
      // attachmentCount, so an admin can tell from the notification alone that
      // there is evidence to open — the URLs themselves live on the request.
      meta: {
        refundRequestId: refundRequest._id,
        purchaseId: purchase._id,
        attachmentCount: attachments.length,
      },
    });

    /* Two emails the notification above can't replace.

       The buyer gets a receipt: the decision was already emailed, the intake
       never was, so someone filing at midnight had no evidence it landed and
       support fielded "did you get my request?" the next morning.

       The team gets the alert: ADMIN_REFUND_REQUESTED is only visible to
       someone who opens the admin panel, and a refund sitting unread is a
       buyer waiting on their money. Both best-effort — the request is already
       saved and must not fail on SMTP. */
    try {
      await sendRefundRequestReceivedEmail({
        to: req.user.email,
        buyerName: req.user.name,
        itemTitle: purchase.prompt.title,
        amount: purchase.pricePaid,
        reason: effectiveReason,
        /* The purchase is the order; the request is what "Track this refund"
           opens on /my-refunds. Without the request id that button lands on the
           buyer's entire refund history and leaves them to find this one. */
        orderId: String(purchase._id),
        refundRequestId: String(refundRequest._id),
        purchasedAt: purchase.purchasedAt || purchase.createdAt,
        requestedAt: refundRequest.createdAt,
      });
    } catch (mailErr) {
      console.error("Refund-received email failed (request still filed):", mailErr.message);
    }

    try {
      await alertRefundRequested({
        itemTitle: purchase.prompt.title,
        buyerName: req.user.name || req.user.email,
        amount: purchase.pricePaid,
        reason: effectiveReason,
        requestedAt: refundRequest.createdAt,
      });
    } catch (mailErr) {
      console.error("Admin refund alert failed:", mailErr.message);
    }

    return res.json({ success: true, refundRequest });
  } catch (err) {
    console.error("refund-request error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/purchase/refund-requests/mine — buyer's own refund request history
router.get("/refund-requests/mine", requireAuth, async (req, res) => {
  try {
    const refundRequests = await RefundRequest.find({ buyer: req.user._id })
      .populate("prompt", "title")
      .sort({ createdAt: -1 });
    return res.json({ success: true, refundRequests });
  } catch (err) {
    console.error("refund-requests/mine error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/purchase/analytics/sales
/* Admin-only. All four analytics routes here were defined with no middleware,
   so revenue by month, revenue by category and seller/buyer trends were
   readable by anyone who knew the URL. No PII in them, but it is the
   platform's commercial position. */
router.get("/analytics/sales", requireAuth, requireAdmin, async (req, res) => {
  try {
    const monthlySales = await Purchase.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          totalSales: { $sum: 1 },
          revenue: { $sum: "$pricePaid" },
        },
      },
      {
        $sort: {
          "_id.year": 1,
          "_id.month": 1,
        },
      },
    ]);

    return res.json({
      success: true,
      monthlySales,
    });
  } catch (err) {
    console.error("Sales analytics error:", err);

    return res.status(500).json({
      success: false,
      error: "server_error",
    });
  }
});

// GET /api/purchase/analytics/sales-by-category?months=6
// Monthly sales count broken down by prompt category — capped to the top N
// categories (by total sales in-range) plus an "Other" bucket, since this
// platform has 20+ categories and a chart can't show that many series at once.
/* Admin-only. All four analytics routes below were defined with no middleware,
   so revenue by month, revenue by category, and seller/buyer trends were
   readable by anyone who knew the URL. No PII in them, but it is the
   platform's commercial position. */
router.get("/analytics/sales-by-category", requireAuth, requireAdmin, async (req, res) => {
  try {
    const TOP_N = 6;
    const monthsBack = Math.max(1, Math.min(24, parseInt(req.query.months, 10) || 6));

    const since = new Date();
    since.setMonth(since.getMonth() - (monthsBack - 1));
    since.setDate(1);
    since.setHours(0, 0, 0, 0);

    const raw = await Purchase.aggregate([
      { $match: { paymentStatus: "SUCCESS", createdAt: { $gte: since } } },
      {
        $lookup: {
          from: "prompts",
          localField: "prompt",
          foreignField: "_id",
          as: "promptDoc",
        },
      },
      { $unwind: "$promptDoc" },
      { $addFields: { categoryId: { $arrayElemAt: ["$promptDoc.categories", 0] } } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
            categoryId: "$categoryId",
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const categoryIds = [...new Set(raw.map((r) => r._id.categoryId).filter(Boolean).map(String))];
    const categoryDocs = await Category.find({ _id: { $in: categoryIds } }).select("name");
    const categoryNameById = new Map(categoryDocs.map((c) => [String(c._id), c.name]));
    const nameFor = (id) => categoryNameById.get(String(id)) || "Uncategorized";

    // Totals across the whole range decide which categories are "top" —
    // not per-month totals, so the top-N set stays stable month to month.
    const totalsByCategory = new Map();
    for (const r of raw) {
      const name = nameFor(r._id.categoryId);
      totalsByCategory.set(name, (totalsByCategory.get(name) || 0) + r.count);
    }

    const topCategories = [...totalsByCategory.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_N)
      .map(([name]) => name);
    const topSet = new Set(topCategories);
    const hasOther = totalsByCategory.size > topCategories.length;

    // Month buckets across the full range, including months with zero sales.
    const monthKeys = [];
    const monthLabels = new Map();
    const cursor = new Date(since);
    for (let i = 0; i < monthsBack; i++) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth() + 1}`;
      monthKeys.push(key);
      monthLabels.set(key, cursor.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
      cursor.setMonth(cursor.getMonth() + 1);
    }

    const rows = new Map(monthKeys.map((k) => [k, { month: monthLabels.get(k) }]));
    for (const r of raw) {
      const key = `${r._id.year}-${r._id.month}`;
      const row = rows.get(key);
      if (!row) continue;
      const name = nameFor(r._id.categoryId);
      const bucket = topSet.has(name) ? name : "Other";
      row[bucket] = (row[bucket] || 0) + r.count;
    }

    return res.json({
      success: true,
      categories: hasOther ? [...topCategories, "Other"] : topCategories,
      data: monthKeys.map((k) => rows.get(k)),
    });
  } catch (err) {
    console.error("Sales-by-category analytics error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// Shared by the two trend endpoints below — builds { key -> label } month
// buckets so months with zero activity still show up as a 0 in the chart.
function buildMonthBuckets(monthsBack) {
  const since = new Date();
  since.setMonth(since.getMonth() - (monthsBack - 1));
  since.setDate(1);
  since.setHours(0, 0, 0, 0);

  const keys = [];
  const labels = new Map();
  const cursor = new Date(since);
  for (let i = 0; i < monthsBack; i++) {
    const key = `${cursor.getFullYear()}-${cursor.getMonth() + 1}`;
    keys.push(key);
    labels.set(key, cursor.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return { since, keys, labels };
}

// GET /api/purchase/analytics/seller-trends?months=6
// Real seller-side signal: money actually paid out to sellers (revenue minus
// platform commission) and how many distinct sellers made at least one sale
// that month — NOT the same platform-wide revenue/count pair shown before.
router.get("/analytics/seller-trends", requireAuth, requireAdmin, async (req, res) => {
  try {
    const monthsBack = Math.max(1, Math.min(24, parseInt(req.query.months, 10) || 6));
    const { since, keys, labels } = buildMonthBuckets(monthsBack);

    const raw = await Purchase.aggregate([
      { $match: { paymentStatus: "SUCCESS", createdAt: { $gte: since } } },
      {
        $lookup: {
          from: "prompts",
          localField: "prompt",
          foreignField: "_id",
          as: "promptDoc",
        },
      },
      { $unwind: "$promptDoc" },
      {
        $group: {
          _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
          earnings: { $sum: { $subtract: ["$pricePaid", { $ifNull: ["$platformCommission", 0] }] } },
          sellerIds: { $addToSet: "$promptDoc.userId" },
        },
      },
    ]);

    const byKey = new Map(raw.map((r) => [`${r._id.year}-${r._id.month}`, r]));

    return res.json({
      success: true,
      data: keys.map((k) => {
        const r = byKey.get(k);
        return {
          month: labels.get(k),
          sellerEarnings: r ? Math.round(r.earnings) : 0,
          activeSellers: r ? r.sellerIds.length : 0,
        };
      }),
    });
  } catch (err) {
    console.error("Seller trends analytics error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// GET /api/purchase/analytics/user-trends?months=6
// Real user-side signal: new signups and total buyer spend per month —
// distinct from the seller-trends numbers above, not a relabeled duplicate.
router.get("/analytics/user-trends", requireAuth, requireAdmin, async (req, res) => {
  try {
    const monthsBack = Math.max(1, Math.min(24, parseInt(req.query.months, 10) || 6));
    const { since, keys, labels } = buildMonthBuckets(monthsBack);

    const [signupsRaw, spendRaw] = await Promise.all([
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
      Purchase.aggregate([
        { $match: { paymentStatus: "SUCCESS", createdAt: { $gte: since } } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            totalSpend: { $sum: "$pricePaid" },
          },
        },
      ]),
    ]);

    const signupsByKey = new Map(signupsRaw.map((r) => [`${r._id.year}-${r._id.month}`, r.count]));
    const spendByKey = new Map(spendRaw.map((r) => [`${r._id.year}-${r._id.month}`, r.totalSpend]));

    return res.json({
      success: true,
      data: keys.map((k) => ({
        month: labels.get(k),
        newSignups: signupsByKey.get(k) || 0,
        totalSpend: Math.round(spendByKey.get(k) || 0),
      })),
    });
  } catch (err) {
    console.error("User trends analytics error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/purchase/trace-leak   body: { leakedText: "..." }
router.post("/trace-leak", requireAuth, async (req, res) => {
  try {
    // TODO: admin-only check yahaan laga lena
    const buyerId = extractWatermark(req.body.leakedText || "");
    if (!buyerId) {
      return res.json({ success: true, buyerId: null, message: "no_watermark_found" });
    }
    return res.json({ success: true, buyerId });
  } catch (err) {
    console.error("trace-leak error:", err);
    return res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports = router;