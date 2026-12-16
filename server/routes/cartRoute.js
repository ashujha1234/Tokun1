
const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");
// Node's crypto module. Without this require, `crypto` resolved to the WebCrypto
// global (Node 18+), which has no createHmac — so /verify threw a TypeError on
// its very first statement and every cart payment 500'd before a single purchase
// was written.
const mongoose = require("mongoose");
const Purchase = require("../models/Purchase");
const { requireAuth, blockIfSuspended, blockOrgTeamMemberPurchase } = require("../utils/auth"); // your JWT middleware
const Cart=require('../models/Cart');
const user=require('../models/User');
const Prompt=require('../models/Prompt');
const { EXCLUSIVE_HOLD_MINUTES, EXCLUSIVE_HOLD_MS } = require("../config/exclusiveHold");
const  razorpay  = require("../utils/razorpay");
const { splitPromptSale } = require("../utils/commission");
// Same rule as POST /api/purchase/verify — one place, so the two checkouts
// cannot disagree about what a valid payment callback is.
const {
  PaymentRejected,
  readPaymentFields,
  resolvePaidOrder,
  assertOrderUnused,
} = require("../utils/paymentIntegrity");
const { promptUnavailableReason, PUBLIC_PROMPT_PROJECTION } = require("../utils/promptVisibility");

/* Cart responses go to someone who has NOT bought these prompts yet. A bare
   populate("items.prompt") returned the whole document — promptText, the code
   assets and their blob URLs — so adding any paid prompt to a cart handed over
   its content for free. Only /verify, which runs after payment and writes the
   buyer's snapshot, loads the full document. */
const CART_PROMPT_POPULATE = { path: "items.prompt", select: PUBLIC_PROMPT_PROJECTION };
const ledger = require("../utils/ledger");
const {
  getSellerLinkedAccountId,
  fetchTransferIdsByAccount,
  transferOnHoldUntil,
} = require("../utils/routePayouts");
// Wallet import removed with the payout fallback — all prompt payouts are
// Razorpay Route transfers now.
const PlatformWallet = require("../models/PlatformWallet");
const { route } = require("./authRoutes");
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
  previewBuyerDiscountForOrder,
  consumeBuyerDiscount,
} = require("../services/referral.service");
const CommissionRebate = require("../models/CommissionRebate");


// POST /api/cart/add/:promptId
router.post("/add/:promptId", requireAuth, async (req, res) => {
  try {
    const { promptId } = req.params;
    if (!mongoose.isValidObjectId(promptId)) {
      return res.status(400).json({ success: false, error: "invalid_prompt_id" });
    }
    const prompt = await Prompt.findById(promptId);

    if (!prompt) {
      return res.status(404).json({ success: false, error: "prompt_not_found" });
    }

    // A seller buying their own listing is self-dealing on sales counts,
    // ratings and referral credit, never a real purchase.
    if (String(prompt.userId) === String(req.user._id)) {
      return res.status(400).json({ success: false, error: "cannot_buy_own_prompt" });
    }

    /* Deleted, flagged by a report, or not cleared by the media check — the
       same gate the marketplace feed applies, and the same one Buy Now applies.
       It used to test `deleted` alone, so a listing that had been flagged (or
       had failed prompt/media validation and was sitting in the review queue)
       could be added from a shared link and then paid for through checkout. */
    const blocked = promptUnavailableReason(prompt);
    if (blocked) {
      return res.status(400).json({ success: false, ...blocked });
    }

    // block if one-time and already sold
    if (prompt.exclusive && prompt.sold) {
      return res.status(400).json({ success: false, error: "prompt_already_sold" });
    }

    // Already bought it — adding it again could only lead to paying twice for
    // the same thing. Caught here so the buyer is told immediately rather than
    // finding out at checkout.
    const owned = await Purchase.findOne({
      buyer: req.user._id,
      prompt: prompt._id,
      paymentStatus: "SUCCESS",
    }).select({ _id: 1 });
    if (owned) {
      return res.status(400).json({
        success: false,
        error: "already_purchased",
        message: "You already own this product — find it in your purchase history.",
      });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    // prevent duplicates
    if (cart.items.find((i) => i.prompt.toString() === promptId)) {
      return res.status(400).json({ success: false, error: "already_in_cart" });
    }

    cart.items.push({ prompt: prompt._id });
    await cart.save();

    // repopulate prompts and filter deleted
    cart = await Cart.findById(cart._id).populate(CART_PROMPT_POPULATE);
    cart.items = cart.items.filter((i) => i.prompt && !i.prompt.deleted);
    await cart.save();

    // calculate totals
    let totalItems = cart.items.length;
    let totalPrice = 0;
    let totalTokunPrice = 0;

    // totalPrice is the sum of list prices; totalTokunPrice is what checkout
    // will actually charge. Routed through the shared split so both agree with
    // /checkout even when a prompt's stored tokun_price is stale.
    cart.items.forEach((item) => {
      const s = splitPromptSale(item.prompt);
      totalPrice += s.listPrice;
      totalTokunPrice += s.buyerPays;
    });

    res.json({
      success: true,
      cart,
      totalItems,
      totalPrice,
      totalTokunPrice,
    });
  } catch (err) {
    console.error("Add to cart error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});


// GET /api/cart
router.get("/", requireAuth, async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate(CART_PROMPT_POPULATE);

    if (!cart) {
      return res.json({
        success: true,
        cart: { items: [] },
        totalItems: 0,
        totalPrice: 0,
        totalTokunPrice: 0,
      });
    }

    /* ✅ filter out anything that is no longer sellable — deleted, flagged by a
       report, or pulled back into the media-validation queue. Was `deleted`
       only, so a flagged listing sat in the cart looking perfectly normal and
       only failed at checkout (and before that gate existed, didn't fail at
       all). Dropped from the saved cart rather than hidden, same as the owned
       items below, so it doesn't come back on the next load. */
    cart.items = cart.items.filter(
      (item) => item.prompt && !promptUnavailableReason(item.prompt)
    );

    // …and anything already owned. A prompt bought outside the cart (Buy Now,
    // or a shared/org purchase) used to stay in the cart forever and get
    // charged for again at checkout. Dropped from the saved cart, not just
    // hidden, so it doesn't reappear on the next load.
    const owned = await Purchase.find({
      buyer: req.user._id,
      paymentStatus: "SUCCESS",
      prompt: { $in: cart.items.map((i) => i.prompt._id) },
    })
      .select({ prompt: 1 })
      .lean();

    if (owned.length) {
      const ownedIds = new Set(owned.map((p) => String(p.prompt)));
      cart.items = cart.items.filter((i) => !ownedIds.has(String(i.prompt._id)));
    }

    // if any items removed, save cart
    await cart.save();

    let totalItems = cart.items.length;
    let totalPrice = 0;
    let totalTokunPrice = 0;
    // Tokun's take across the cart — the ceiling for the buyer's welcome
    // discount, exactly as /checkout computes it.
    let tokunCut = 0;
    const sellerIds = new Set();

    // totalPrice is the sum of list prices; totalTokunPrice is what checkout
    // will actually charge. Routed through the shared split so both agree with
    // /checkout even when a prompt's stored tokun_price is stale.
    cart.items.forEach((item) => {
      const s = splitPromptSale(item.prompt);
      totalPrice += s.listPrice;
      // Free items are delivered by checkout but never charged for.
      if (!item.prompt.free) {
        totalTokunPrice += s.buyerPays;
        tokunCut += s.platformCut;
        if (item.prompt.userId) sellerIds.add(String(item.prompt.userId));
      }
    });

    /* The buyer's Refer & Earn welcome discount, previewed across the whole
       cart.

       /checkout has always applied this — one credit, one payment, taken off the
       cart total — but nothing said so before the payment sheet opened. A buyer
       holding a 5% credit saw the full total on the cart page with no sign it
       would come off, which reads as "the referral discount doesn't work on
       carts".

       Seller waivers come off the ceiling first, because checkout settles those
       first out of the same pot — ignoring them here could preview a discount
       bigger than the one actually charged. */
    let welcomeDiscount = null;

    if (totalTokunPrice > 0) {
      try {
        let ceiling = tokunCut;

        /* One query for every seller in the cart, instead of one findOne per
           seller inside the loop. This runs on GET /cart, so it fired on every
           cart render.

           The original took the SOONEST-EXPIRING active waiver per seller
           (`.sort({ expiresAt: 1 })` + findOne). That is preserved by sorting
           the batched result the same way and keeping the first row seen for
           each seller — `Map.set` is skipped on subsequent rows, so first wins,
           and first is soonest. */
        /* [...sellerIds], not sellerIds — it is a Set (declared above), and
           $in needs an array. Handed a Set, Mongoose casts it as a single
           value and throws:

             Cast to ObjectId failed for value "Set(1) { '6a72...' }"
               (type Set) at path "userId" for model "CommissionRebate"

           The loop this replaced iterated the Set with for..of, which works,
           so the type was easy to miss when batching the query. */
        const waiverRows = await CommissionRebate.find({
          userId: { $in: [...sellerIds] },
          kind: "seller_commission",
          status: "ACTIVE",
          expiresAt: { $gt: new Date() },
        })
          .sort({ expiresAt: 1 })
          .lean();

        const soonestWaiverBySeller = new Map();
        for (const w of waiverRows) {
          const key = String(w.userId);
          if (!soonestWaiverBySeller.has(key)) soonestWaiverBySeller.set(key, w);
        }

        for (const sellerId of sellerIds) {
          const waiver = soonestWaiverBySeller.get(String(sellerId));
          if (waiver) ceiling -= Number(waiver.maxAmount || 0);
        }

        const preview = await previewBuyerDiscountForOrder({
          buyerId: req.user._id,
          buyerPays: totalTokunPrice,
          tokunCut: Math.max(0, +ceiling.toFixed(2)),
        });

        if (preview) {
          welcomeDiscount = {
            percent: preview.percent,
            maxAmount: preview.maxAmount,
            amount: preview.discount,
            expiresAt: preview.expiresAt,
          };
        }
      } catch (discountErr) {
        // A cart that can't preview its discount still has to render.
        console.error("Cart discount preview failed:", discountErr.message);
      }
    }

    res.json({
      success: true,
      cart,
      totalItems,
      totalPrice,
      totalTokunPrice,
      /* What the buyer will actually be charged, discount included — so the cart
         page doesn't have to do this subtraction itself and get it wrong. */
      payableTotal: +Math.max(0, totalTokunPrice - (welcomeDiscount?.amount || 0)).toFixed(2),
      welcomeDiscount,
    });
  } catch (err) {
    console.error("Cart fetch error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});


// DELETE /api/cart/remove/:promptId
router.delete("/remove/:promptId", requireAuth, async (req, res) => {
  try {
    const { promptId } = req.params;
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ success: false, error: "cart_not_found" });

    cart.items = cart.items.filter((i) => i.prompt.toString() !== promptId);
    await cart.save();

    res.json({ success: true, cart });
  } catch (err) {
    res.status(500).json({ success: false, error: "server_error" });
  }
});


// POST /api/cart/checkout
router.post("/checkout", requireAuth, blockIfSuspended, blockOrgTeamMemberPurchase, async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate(CART_PROMPT_POPULATE);
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ success: false, error: "cart_empty" });
    }

    // Anything the buyer already owns must not be charged for. /verify skips
    // creating a duplicate purchase for these, so without this the buyer would
    // pay for the item and get no purchase record in return. This is the money
    // side of the same problem GET / fixes for display.
    const alreadyOwned = await Purchase.find({
      buyer: req.user._id,
      paymentStatus: "SUCCESS",
      prompt: { $in: cart.items.map((i) => i.prompt?._id).filter(Boolean) },
    })
      .select({ prompt: 1 })
      .lean();
    const ownedIds = new Set(alreadyOwned.map((p) => String(p.prompt)));

    const payableItems = cart.items.filter(
      (i) => i.prompt && !ownedIds.has(String(i.prompt._id))
    );

    if (payableItems.length === 0) {
      return res.status(400).json({
        success: false,
        error: "cart_already_purchased",
        message: "You already own everything in your cart.",
      });
    }

    // calculate total
    let totalAmount = 0;
    const purchasablePrompts = [];

    // linked account id -> paise owed to that seller across this whole cart.
    // Aggregated per account rather than per prompt because a cart can hold two
    // prompts from the same seller, and Razorpay wants one transfer per
    // recipient on an order.
    const transferPaiseByAccount = new Map();
    /* Credits held during this checkout, bound to the order once it exists.
       A cart can hold prompts from several sellers, so there can be more than
       one — each is that seller's own credit, spent on their own line. */
    const reservedCredits = [];
    let tokunCutPaise = 0;
    /* The exact lines this order charges for, persisted against the order id
       below. /verify grants these and only these — see checkoutSnapshots on
       the Cart model. */
    const snapshotLines = [];
    const snapshotLine = (p, split) => ({
      prompt: p._id,
      buyerPays: Number(split.buyerPays || 0),
      listPrice: Number(split.listPrice || 0),
      platformFee: Number(split.platformFee || 0),
      platformFeeGst: Number(split.platformFeeGst || 0),
      sellerFee: Number(split.sellerFee || 0),
      sellerNet: Number(split.sellerNet || 0),
      platformCut: Number(split.platformCut || 0),
    });

    for (let item of payableItems) {
      const p = item.prompt;

      /* Re-checked here, not just at /add. A cart is not a snapshot — it can sit
         for days, and a listing can be flagged, deleted, or fail its media check
         at any point after it went in. Without this, anything already in a cart
         was permanently past the gate: the one place that checked was the moment
         it was added.

         Checked BEFORE the `free` shortcut below, because a free product still
         gets delivered by checkout — "no payment" is not "no gate". */
      const blocked = promptUnavailableReason(p);
      if (blocked) {
        return res.status(400).json({
          success: false,
          error: `${blocked.error}: ${p.title}`,
          message: `"${p.title}" isn't available any more. Remove it from your cart to check out.`,
        });
      }

      // skip free prompts → they don't require payment
      if (p.free) {
        purchasablePrompts.push(p);
        snapshotLines.push(snapshotLine(p, splitPromptSale(p)));
        continue;
      }

      // block if exclusive already sold
      if (p.exclusive && p.sold) {
        return res.status(400).json({ success: false, error: `prompt_already_sold: ${p.title}` });
      }

      /* Same gate as single-prompt checkout: every seller in the cart needs an
         activated linked account, not just the ones whose listing carries
         requiresSellerVerification. That flag defaults to false and is only
         set on new uploads, so gating on it let a legacy listing through and
         sent its seller's share to the internal Wallet — a payout path that no
         longer exists. */
      const linkedAccountId = await getSellerLinkedAccountId(p.userId);
      if (!linkedAccountId) {
        return res.status(403).json({
          success: false,
          error: `seller_not_verified: ${p.title}`,
          message: `"${p.title}" can't be bought right now — its Creator hasn't finished payout setup. Remove it from your cart to check out.`,
        });
      }

      // Same buyer-facing figure as single-prompt checkout. Routed through the
      // shared split so a prompt with a stale tokun_price of 0 doesn't silently
      // contribute ₹0 to the order total.
      const split = splitPromptSale(p);
      totalAmount += Math.round(split.buyerPays * 100); // Razorpay in paise
      /* Tokun's cut across the whole cart, less anything a seller's own waiver
         has already given away. This is the ceiling for the buyer's discount
         below — the two rewards share one pot. */
      tokunCutPaise += Math.round(split.platformCut * 100);

      // Attach this seller's share to the order, exactly as single-prompt
      // checkout does. Without this the cart took the buyer's money and left it
      // in Tokun's balance — sellers were never paid for a cart purchase at all.
      if (linkedAccountId) {
        /* Refer & Earn, same rule as Buy Now.
           It has to be here too: which checkout a buyer happens to use is not
           something the seller controls, and "your next sale is commission-free
           — unless they add it to the cart first" is not a promise anyone can
           act on. */
        let sellerReceives = split.sellerNet;
        try {
          const credit = await reserveCreditForOrder({
            sellerId: p.userId,
            listPrice: split.listPrice,
          });
          if (credit) {
            const waived = Math.min(split.sellerFee, credit.maxAmount);
            sellerReceives = +(split.sellerNet + waived).toFixed(2);
            tokunCutPaise -= Math.round(waived * 100);
            reservedCredits.push({ credit, sellerId: p.userId, waived });
          }
        } catch (creditErr) {
          console.error("Cart referral credit lookup failed (sale unaffected):", creditErr.message);
        }

        const key = String(linkedAccountId);
        transferPaiseByAccount.set(
          key,
          (transferPaiseByAccount.get(key) || 0) + Math.round(sellerReceives * 100)
        );
      }

      purchasablePrompts.push(p);
      snapshotLines.push(snapshotLine(p, split));
    }

    /* The buyer's Refer & Earn welcome discount, applied once across the whole
       cart rather than per item — it is one credit, and a cart is one payment.
       Ceiling is what's left of Tokun's cut after any seller waivers above, so
       the transfers can never add up to more than the buyer pays. */
    let cartDiscount = 0;
    let buyerDiscountCredit = null;

    if (totalAmount > 0) {
      try {
        const held = await reserveBuyerDiscount({
          buyerId: req.user._id,
          buyerPays: totalAmount / 100,
          tokunCut: Math.max(0, tokunCutPaise / 100),
        });
        if (held) {
          cartDiscount = held.discount;
          buyerDiscountCredit = held.credit;
          totalAmount -= Math.round(cartDiscount * 100);
        }
      } catch (discountErr) {
        console.error("Cart buyer discount failed (checkout unaffected):", discountErr.message);
      }
    }

    // create one Razorpay order for all paid prompts
    let order = null;
    if (totalAmount > 0) {
      const shortReceipt = `tokun_cart${req.user._id.toString().slice(-6)}t${Date.now().toString().slice(-6)}`;

      const orderPayload = {
        amount: totalAmount,
        currency: "INR",
        receipt: shortReceipt,
        notes: {
          project: "Tokun",
          kind: "CART_CHECKOUT",
          userId: String(req.user._id),
        },
      };

      if (transferPaiseByAccount.size > 0) {
        orderPayload.transfers = [...transferPaiseByAccount.entries()].map(([account, amount]) => ({
          account,
          amount,
          currency: "INR",
          on_hold: 1,
          on_hold_until: transferOnHoldUntil(),
        }));
      }

      /* ── HOLD EVERY ONE-TIME PRODUCT IN THE CART ────────────────────────
       *
       * The same hold Buy Now takes (see purchaseRoutes.js create-order), for
       * the same reason: `sold` is not set until /verify, so without this two
       * people could both pay for a product only one of them can own — and the
       * cart's own loser is handled worse than Buy Now's, because /verify skips
       * a line that has been sold in the meantime and the buyer simply does not
       * get it.
       *
       * Taken for every exclusive line at once. If any one of them is already
       * held or sold, the holds taken so far are handed straight back and the
       * whole checkout is refused by name — a cart is bought as a unit, so
       * letting it through minus one line would charge for something the buyer
       * did not agree to. */
      const exclusiveLines = purchasablePrompts.filter((p) => p.exclusive);
      const heldIds = [];

      const releaseHolds = async () => {
        if (!heldIds.length) return;
        await Prompt.updateMany(
          { _id: { $in: heldIds }, reservedBy: req.user._id, sold: false },
          { $set: { reservedBy: null, reservedUntil: null } }
        ).catch((releaseErr) =>
          console.error("cart checkout: could not release exclusive holds:", releaseErr?.message)
        );
      };

      for (const p of exclusiveLines) {
        const now = new Date();
        const held = await Prompt.findOneAndUpdate(
          {
            _id: p._id,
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
          await releaseHolds();
          const current = await Prompt.findById(p._id).select("sold").lean();
          return res.status(409).json({
            success: false,
            error: current?.sold ? `prompt_already_sold: ${p.title}` : `prompt_reserved: ${p.title}`,
            message: current?.sold
              ? `"${p.title}" has just been bought by someone else. Remove it from your cart to check out.`
              : `Someone else is checking out "${p.title}" right now. If they don't complete it, it comes back within ${EXCLUSIVE_HOLD_MINUTES} minutes.`,
          });
        }
        heldIds.push(p._id);
      }

      try {
        order = await razorpay.orders.create(orderPayload);
      } catch (orderErr) {
        // No checkout, so the holds protect nothing — give them back rather
        // than make the next buyer wait them out.
        await releaseHolds();
        throw orderErr;
      }

      /* Bind the lines to the order. If this can't be written, /verify would
         have nothing to grant against, so the checkout is refused here rather
         than letting the buyer pay for an order that can never be delivered. */
      try {
        await Cart.updateOne(
          { _id: cart._id },
          {
            $push: {
              checkoutSnapshots: {
                $each: [{ orderId: String(order.id), items: snapshotLines, createdAt: new Date() }],
                $slice: -5,
              },
            },
          }
        );
      } catch (snapErr) {
        await releaseHolds();
        throw snapErr;
      }

      // Bind each held credit to the order that now exists — /verify matches
      // on it exactly. See the note on reservedForOrderId.
      for (const { credit } of reservedCredits) {
        await bindCreditToOrder(credit._id, order.id).catch((e) =>
          console.error("Cart referral credit bind failed:", e.message)
        );
      }
      if (buyerDiscountCredit) {
        await bindCreditToOrder(buyerDiscountCredit._id, order.id).catch((e) =>
          console.error("Cart buyer discount bind failed:", e.message)
        );
      }
    }

    res.json({
      success: true,
      order,
      // Same reason as single-prompt checkout: the key that created the order
      // has to be the key checkout opens with, or Razorpay 401s.
      keyId: process.env.RAZORPAY_KEY_ID,
      prompts: purchasablePrompts.map((p) => ({ id: p._id, title: p.title, toatalprice: p.tokun_price})),
    });
  } catch (err) {
    console.error("Cart checkout error:", err);
    res.status(500).json({ success: false, error: "server_error" });
  }
});

// POST /api/cart/verify
router.post("/verify", requireAuth, blockIfSuspended, async (req, res) => {
  try {
    // All three spellings accepted — see readPaymentFields. `pricePaid` rides
    // along in this body and is ignored: the charge comes off the order.
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      readPaymentFields(req.body);

    /* What this order was for is the snapshot checkout wrote against it — NOT
       the live cart. The cart is only read to find that snapshot: verifying
       against its current contents let a buyer pay for listing A, swap in a
       same-priced listing B, and be granted B. */
    const cart = await Cart.findOne({ user: req.user._id })
      .select({ checkoutSnapshots: 1 })
      .lean();
    const snapshot = (cart?.checkoutSnapshots || []).find(
      (s) => s.orderId && s.orderId === String(razorpayOrderId || "")
    );
    if (!snapshot || !Array.isArray(snapshot.items) || snapshot.items.length === 0) {
      console.warn(
        `cart verify rejected (checkout_snapshot_missing) buyer=${req.user._id} order=${razorpayOrderId}`
      );
      return res.status(400).json({ success: false, error: "checkout_snapshot_missing" });
    }

    /* The signature used to be the entire check, and this endpoint is the worse
       half of that story: it reads the cart AT VERIFY TIME, so a signature from
       a paid ₹10 cart could be replayed against a cart refilled with anything.
       See utils/paymentIntegrity.js. The order carries notes.userId and
       notes.kind, so the callback is checked against the order it claims to be
       for, and an order can only be redeemed once. */
    let orderAmountPaid = 0;
    try {
      await assertOrderUnused(razorpayOrderId);
      ({ amountPaid: orderAmountPaid } = await resolvePaidOrder({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        buyerId: req.user._id,
        kind: "CART_CHECKOUT",
      }));
    } catch (rejected) {
      if (rejected instanceof PaymentRejected) {
        console.warn(
          `cart verify rejected (${rejected.code}) buyer=${req.user._id} order=${razorpayOrderId}`
        );
        return res.status(rejected.status).json({
          success: false,
          error: rejected.code,
          message: rejected.buyerMessage,
        });
      }
      throw rejected;
    }

    /* Load exactly the snapshot's prompts — full documents, because this is
       where the buyer's purchase snapshot is written. A line whose prompt no
       longer exists at all can't be delivered, and the order is refused as a
       whole rather than granted minus a line the buyer paid for. */
    const snapshotIds = [...new Set(snapshot.items.map((l) => String(l.prompt)))];
    const promptDocs = await Prompt.find({ _id: { $in: snapshotIds } });
    const promptById = new Map(promptDocs.map((d) => [String(d._id), d]));
    if (promptById.size !== snapshotIds.length) {
      console.error(
        `cart verify: snapshot prompt(s) missing — buyer=${req.user._id} order=${razorpayOrderId} payment=${razorpayPaymentId}`
      );
      return res.status(409).json({
        success: false,
        error: "checkout_snapshot_mismatch",
        message:
          "Your payment went through but a product in it no longer exists. Please contact support with your payment ID.",
        razorpayPaymentId,
      });
    }
    // One entry per snapshot line: the live document (written to below) and the
    // split checkout priced it at (what Razorpay was actually told to charge).
    const lines = snapshot.items.map((l) => ({ p: promptById.get(String(l.prompt)), snap: l }));

    /* The buyer's welcome discount, if this checkout spent one. Read once here
       rather than per line: it was applied to the ORDER as a whole, and the
       loop below shares it out across the lines. */
    const buyerDiscountCreditDoc = await CommissionRebate.findOne({
      userId: req.user._id,
      kind: "buyer_discount",
      status: { $in: ["RESERVED", "USED"] },
      reservedForOrderId: String(razorpayOrderId || ""),
    }).lean();

    /* The denominator for that share-out — what the order came to before the
       discount, as checkout priced it (the snapshot, not today's prices). */
    const cartTotalBeforeDiscount = lines.reduce(
      (sum, { snap }) => sum + Number(snap.buyerPays || 0),
      0
    );

    /* Taken from the ORDER — resolvePaidOrder already fetched it above, so this
       is the same figure with no second call.

       Reading it off the credit alone recorded the full price whenever that
       lookup came back empty, while the card had been charged the discounted
       amount: the purchase rows said ₹1,030 on a sale paid at ₹978.50. And the
       lookup can come back empty without the buyer doing anything wrong — the
       reservation is released when a checkout looks abandoned, and
       bindCreditToOrder's failure is logged rather than raised. Razorpay was
       handed the discounted figure at checkout, so its order is the only record
       that cannot disagree with the card. */
    let cartDiscountApplied =
      orderAmountPaid > 0
        ? +Math.max(0, cartTotalBeforeDiscount - orderAmountPaid).toFixed(2)
        : Number(buyerDiscountCreditDoc?.amountPaid || 0);

    /* ── The cart must still be the cart that was paid for ──────────────────
       A cart order's notes carry the buyer but no item list, so unlike the
       single-listing endpoint there is nothing to bind line-by-line. What CAN
       be checked is the money: the gap between what this cart costs now and
       what Razorpay actually charged is a discount, and a discount is only
       legitimate up to the credit this buyer actually holds for this order.

       Anything beyond that means the cart grew after payment — add a ₹10 item,
       check out, pay, then refill the cart with ₹50,000 of listings and post
       the same callback. Without this the excess was silently absorbed into
       `cartDiscountApplied` and every line was granted.

       ₹1 of tolerance for the rounding that per-line splitPromptSale does
       against a single order amount. */
    const discountEntitlement = Number(buyerDiscountCreditDoc?.amountPaid || 0);
    if (cartDiscountApplied > discountEntitlement + 1) {
      console.warn(
        `cart verify rejected (cart_changed_after_payment) buyer=${req.user._id} ` +
          `order=${razorpayOrderId} paid=${orderAmountPaid} cartNow=${cartTotalBeforeDiscount.toFixed(2)} ` +
          `entitled=${discountEntitlement}`
      );
      return res.status(400).json({ success: false, error: "cart_changed_after_payment" });
    }

    // Which sellers Razorpay already paid via a Route transfer on this order.
    // Looked up once for the whole payment rather than per item — a cart order
    // carries one transfer per seller, keyed by their linked account id.
    //
    // Failing this lookup is not fatal: the Wallet fallback below still pays
    // every seller correctly, which is the same trade-off single-prompt checkout
    // makes. It must NOT throw, or the buyer pays and receives nothing.
    let transferIdsByAccount = new Map();
    try {
      transferIdsByAccount = await fetchTransferIdsByAccount(razorpayPaymentId);
    } catch (routeErr) {
      console.error("Cart: Route transfer lookup failed (falling back to Wallet):", routeErr?.message);
    }

    // Each seller's linked account, resolved BEFORE the transaction opens so no
    // avoidable reads run inside it.
    const linkedAccountBySeller = new Map();
    for (const { p } of lines) {
      const sellerId = String(p?.userId || "");
      if (sellerId && !linkedAccountBySeller.has(sellerId)) {
        linkedAccountBySeller.set(sellerId, await getSellerLinkedAccountId(p.userId));
      }
    }

    // ── Everything that records the sale happens in ONE transaction ─────────
    // A cart can pay several sellers at once. Without this, a failure partway
    // through left some sellers paid and others not, some prompts marked sold
    // and others not, and the cart un-cleared — against a payment Razorpay had
    // already taken in full. Either the whole cart lands or none of it does.
    //
    // Nothing in here swallows its error: a failed wallet credit must roll the
    // purchases back, not be logged and forgotten.
    const purchases = [];
    /* Lines whose commission was waived. Credits are closed out AFTER the
       transaction commits — marking one spent inside a transaction that then
       rolls back would burn the reward on a sale that never happened. */
    const waivedLines = [];
    // Ledger rows are COLLECTED inside the transaction and written after it
    // commits. Writing them inline would either join the transaction (so a
    // bookkeeping failure could abort a paid checkout) or sit outside it (so a
    // rolled-back checkout would leave ledger rows for purchases that never
    // existed). Neither is acceptable in a ledger.
    let ledgerRows = [];
    /* Set by the loop below when a one-time product in this cart turns out to
       have been bought by someone else. Declared out here because the catch
       needs it to tell that abort apart from a genuine failure — the two owe
       the buyer completely different things. */
    let lostToAnotherBuyer = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Reset on retry — withTransaction may run this callback more than once
        // on a transient error, and appending twice would duplicate the invoice.
        purchases.length = 0;
        ledgerRows = [];
        lostToAnotherBuyer = null;

        /* Both per-item lookups below used to run INSIDE the loop: one
           Purchase.findOne and one CommissionRebate.findOne per line, so a
           10-item cart made 20 round trips before it wrote anything — on the
           payment path, serially, inside a transaction that holds locks the
           whole time.

           Hoisted here rather than outside withTransaction so they stay on the
           same session and therefore the same snapshot the loop reads; moving
           them out would have changed the isolation, not just the count. */
        const promptIds = lines.map(({ p }) => p._id);
        const sellerIds = [
          ...new Set(lines.map(({ p }) => String(p.userId)).filter(Boolean)),
        ];

        const ownedRows = await Purchase.find({
          buyer: req.user._id,
          prompt: { $in: promptIds },
          paymentStatus: "SUCCESS",
        })
          .select({ prompt: 1 })
          .session(session)
          .lean();

        /* A Set of prompt ids the buyer already owns.

           This is ALSO the guard against the same prompt appearing twice in one
           cart: the per-item findOne caught that, because by the second line the
           first Purchase.create had already committed within the transaction. A
           batched read taken once cannot see writes made later in the loop, so
           ids are added to this set as they are created (see below). Without
           that, a duplicated cart line would be charged twice. */
        const owned = new Set(ownedRows.map((r) => String(r.prompt)));

        const rebateRows = await CommissionRebate.find({
          userId: { $in: sellerIds },
          status: "RESERVED",
          reservedForOrderId: String(razorpayOrderId || ""),
        })
          .session(session)
          .lean();

        /* Keyed by seller, which reproduces findOne's behaviour exactly —
           including that two lines from the SAME seller both match the same
           reserved rebate. Whether that should waive twice is a question about
           CommissionRebate.maxAmount semantics, not about this loop, so it is
           left as it was rather than quietly changed here. */
        const rebateBySeller = new Map(rebateRows.map((r) => [String(r.userId), r]));

        for (const { p, snap } of lines) {

          // skip free prompts (still save record)
          if (p.free || (!p.free && !p.exclusive) || (p.exclusive && !p.sold)) {
            // Don't process a prompt the buyer already owns. Guards a
            // double-submitted /verify, a retry of this transaction, and a
            // duplicated line within this same cart — see `owned` above.
            if (owned.has(String(p._id))) continue;

            // Priced as checkout priced it — the Route transfers on this order
            // were built from these figures, not from whatever the listing
            // says now.
            const split = snap;

            /* Refer & Earn: was this seller's line built commission-free?
               Matched on the order this checkout created, so a stale hold from
               somebody's abandoned cart can't be read as this one. The numbers
               recorded below have to be the ones Razorpay actually transferred
               — the refund path recovers `pricePaid − platformCommission`. */
            const waivedCredit = rebateBySeller.get(String(p.userId)) || null;

            const commissionWaived = waivedCredit
              ? Math.min(split.sellerFee, waivedCredit.maxAmount)
              : 0;
            const sellerNet = +(split.sellerNet + commissionWaived).toFixed(2);

            /* The cart-level welcome discount, spread across the lines in
               proportion to what each one cost.

               It has to be split: a refund gives back one purchase's
               `pricePaid`, so charging the whole discount to a single line
               would over-refund every other line in the cart and under-refund
               that one. */
            const lineShare = cartTotalBeforeDiscount > 0
              ? split.buyerPays / cartTotalBeforeDiscount
              : 0;
            const lineDiscount = +(cartDiscountApplied * lineShare).toFixed(2);
            const chargedForLine = +(split.buyerPays - lineDiscount).toFixed(2);
            const platformCut = +(chargedForLine - sellerNet).toFixed(2);

            if (commissionWaived > 0) waivedLines.push({ sellerId: p.userId, commissionWaived, title: p.title });

            const [purchase] = await Purchase.create(
              [
                {
                  buyer: req.user._id,
                  prompt: p._id,
                  pricePaid: chargedForLine,
                  // Tokun's total cut (buyer-side fee + seller-side fee). The
                  // refund path recovers `pricePaid − platformCommission` from
                  // the seller, so omitting this — as this route used to — made a
                  // cart refund try to claw back the full amount from a seller
                  // who was only ever paid the net.
                  platformCommission: platformCut,
                  // The non-refundable half of that cut, itemised — a refund
                  // returns the list price and keeps these.
                  platformFee: split.platformFee,
                  platformFeeGst: split.platformFeeGst,
                  razorpayPaymentId,
                  razorpayOrderId,
                  paymentStatus: "SUCCESS",
                  promptSnapshot: {
                    title: p.title,
                    description: p.description,
                    promptText: p.promptText,
                    attachment: p.attachment,
                    uploadCode: p.uploadCode,
                    // Same reason as the direct-purchase snapshot: pasted
                    // snippets exist nowhere else once a listing is deleted.
                    codeAssets: p.codeAssets,
                    originalPrice: p.price,
                  },
                },
              ],
              { session }
            );

            // mark exclusive as sold
            if (p.exclusive) {
              p.sold = true;
            }

            p.salesCount += 1;
            // What was actually transferred, waiver included.
            p.totalRevenue += sellerNet;

            // ── Pay the seller ──────────────────────────────────────────────
            // Free prompts owe nobody anything; everything else is paid exactly
            // once, by whichever of the two paths applies.
            if (sellerNet > 0) {
              const linkedAccountId = linkedAccountBySeller.get(String(p.userId));
              const routeTransferId = linkedAccountId
                ? transferIdsByAccount.get(String(linkedAccountId))
                : null;

              if (routeTransferId) {
                // Razorpay already moved it at order time — record which
                // transfer covered this row so a refund reverses the right one.
                purchase.routeTransferId = routeTransferId;
              }
              /* No `else` any more. It used to credit the internal Wallet, and
                 that was wrong in both directions: a seller with a linked
                 account whose transfer id merely failed to resolve got paid
                 twice, and a seller without one was being paid through a
                 mechanism that no longer exists. Checkout now requires every
                 seller in the cart to have an activated linked account (see
                 the gate at order creation), so Route is the only path. */

              // Earnings and tax recorded apart: platformCut includes the GST
              // charged on the fee, and that portion is owed to the government
              // rather than withdrawable by Tokun.
              await PlatformWallet.recordCommission(
                +(platformCut - Number(split.platformFeeGst || 0)).toFixed(2),
                {
                  source: "prompt_purchase",
                  refId: purchase._id,
                  description: `Commission: "${p.title}"`,
                  session,
                }
              );

              await PlatformWallet.recordGst(Number(split.platformFeeGst || 0), {
                source: "prompt_purchase",
                refId: purchase._id,
                description: `GST on fee: "${p.title}"`,
                session,
              });
            }

            await purchase.save({ session });
            await p.save({ session });

            req.user.purchasedPrompts.push(purchase._id);
            purchases.push(purchase);

            /* Keeps the batched ownership set in step with what this loop has
               just written. The per-item findOne this replaced saw its own
               earlier writes inside the transaction; a set read once before the
               loop does not, so a cart holding the same prompt on two lines
               would otherwise be charged for it twice. */
            owned.add(String(p._id));

            // Pure JS, no I/O — cannot affect the transaction. Flushed below,
            // once the commit has actually happened.
            //
            // NOTE there is no per-item PAYMENT row. The buyer made ONE payment
            // for the whole cart, and the ledger records what happened, not how
            // many things it bought — a row per item would report a ₹900 cart
            // as ₹900 collected three times. The single payment row is written
            // after the loop; the per-seller rows below are the ones that
            // genuinely differ per item.
            if (sellerNet > 0) {
              // Always a Route transfer now. A missing id means we failed to
              // read it, not that the money didn't move — flagged rather than
              // reclassified as some other kind of payout.
              const resolvedTransfer = !!purchase.routeTransferId;
              ledgerRows.push({
                kind: "TRANSFER",
                direction: "OUT",
                purpose: "PROMPT_PURCHASE",
                amount: ledger.toPaise(sellerNet),
                occurredAt: new Date(),
                razorpayTransferId: purchase.routeTransferId || "",
                razorpayPaymentId,
                source: "api",
                user: p.userId,
                counterparty: req.user._id,
                purchase: purchase._id,
                prompt: p._id,
                meta: {
                  via: "route",
                  viaCart: true,
                  ...(resolvedTransfer ? {} : { needsReconciliation: true }),
                },
              });
            }
          } else {
            /* A one-time product that was bought by somebody else between this
               buyer's checkout and this moment — the only way past the hold
               taken at checkout is for that hold to have lapsed while they were
               on Razorpay.
               
               This line used to be skipped in silence: the buyer paid for the
               whole cart, this product was simply not delivered, and nothing
               told them or us. Aborting instead, so the transaction writes
               NOTHING and the catch below returns the entire payment.

               The whole payment rather than this line's share, deliberately.
               The cart carries a discount spread across its lines and one Route
               transfer per seller, so a per-line refund is arithmetic that has
               to be exactly right about money; reverse_all is exact by
               construction. A buyer who wanted five things and can have four
               would rather choose again than be charged for a cart they did not
               agree to. */
            lostToAnotherBuyer = p.title || "A one-time product";
            throw new Error("cart_line_sold_elsewhere");
          }
        }

        await req.user.save({ session });
        // Take out only what this order bought (and its snapshot). Anything
        // added to the cart after checkout stays there, unpaid and ungranted.
        await Cart.updateOne(
          { user: req.user._id },
          {
            $pull: {
              items: { prompt: { $in: promptIds } },
              checkoutSnapshots: { orderId: String(razorpayOrderId || "") },
            },
          },
          { session }
        );
      });
    } catch (txErr) {
      /* Nothing was written either way — the difference is whose fault it is
         and therefore what happens to the money. */
      if (lostToAnotherBuyer) {
        let refunded = null;
        try {
          refunded = await razorpay.payments.refund(razorpayPaymentId, {
            notes: {
              reason: "A one-time product in this cart was bought by someone else first",
              userId: String(req.user._id),
            },
            reverse_all: 1,
          });
        } catch (refundErr) {
          console.error(
            `REFUND FAILED for lost cart race — buyer ${req.user._id} paid (payment ${razorpayPaymentId}) and has NOT been refunded:`,
            refundErr?.message
          );
        }

        return res.status(409).json({
          success: false,
          error: "prompt_already_sold",
          message: refunded
            ? `"${lostToAnotherBuyer}" was bought by someone else moments before your payment went through. Nothing in this cart was charged for — your payment has been refunded in full, and it usually reaches your account within 5-7 working days.`
            : `"${lostToAnotherBuyer}" was bought by someone else moments before your payment went through. Your refund could not be sent automatically — please contact support with your payment ID and we will return it.`,
          razorpayPaymentId,
        });
      }

      // Nothing was written — the buyer's payment stands, so this has to be
      // visible and retryable rather than reported as success.
      console.error("Cart verify transaction failed — nothing recorded:", txErr);
      return res.status(500).json({
        success: false,
        error: "cart_verify_failed",
        message:
          "Your payment went through but we couldn't record the purchase. Our team has been notified — please contact support with your payment ID.",
        razorpayPaymentId,
      });
    } finally {
      await session.endSession();
    }

    /* ── ANSWER THE BUYER HERE ────────────────────────────────────────────────
       The transaction has committed, so every prompt in the cart is owned and
       the cart is cleared — that is the whole of what the buyer is waiting to
       hear. What follows is ledger rows and an invoice email, and the email
       alone (Gmail SMTP, two PDF attachments) took seconds the buyer spent
       staring at Razorpay's spinner. Both already treated their own failures
       as non-fatal, so neither belongs in front of the response. */
    res.json({ success: true, purchases });

    if (cartDiscountApplied > 0) {
      try {
        await consumeBuyerDiscount({
          buyerId: req.user._id,
          razorpayOrderId,
          purchaseId: purchases[0]?._id || null,
          discount: cartDiscountApplied,
        });
      } catch (discountErr) {
        console.error("Cart buyer discount consume failed:", discountErr.message);
      }
    }

    /* Close out any Refer & Earn credits this checkout spent. No money moves
       here — Razorpay already transferred the larger amount to each seller. */
    for (const line of waivedLines) {
      try {
        const bought = purchases.find((pu) => String(pu.prompt) === String(line.sellerId));
        await consumeReservedCredit({
          sellerId: line.sellerId,
          razorpayOrderId,
          purchaseId: bought?._id || null,
          amountWaived: line.commissionWaived,
          promptTitle: line.title,
        });
      } catch (creditErr) {
        console.error("Cart referral credit consume failed:", creditErr.message);
      }
    }

    settleAfterCheckout().catch((bgErr) => {
      console.error("Post-checkout settlement failed:", bgErr);
    });

    async function settleAfterCheckout() {
      /* -------------------- LEDGER (safe — the transaction has committed) ----- */
      if (purchases.length > 0) {
        // One payment in, once. Deduped against the webhook's own row for the
        // same payment id, so whichever arrives first wins and the other is a
        // no-op. The individual purchases live in meta rather than in the
        // linkage columns, because this row belongs to all of them.
        const cartTotal = purchases.reduce((sum, p) => sum + Number(p.pricePaid || 0), 0);
        await ledger.record({
          kind: "PAYMENT",
          direction: "IN",
          purpose: "PROMPT_PURCHASE",
          amount: ledger.toPaise(cartTotal),
          occurredAt: purchases[0].purchasedAt || new Date(),
          razorpayPaymentId,
          razorpayOrderId,
          source: "api",
          user: req.user._id,
          meta: {
            viaCart: true,
            items: purchases.length,
            purchaseIds: purchases.map((p) => String(p._id)),
          },
        });
      }

      // Sequential rather than Promise.all: a burst of concurrent duplicate-key
      // errors is noisier than it's worth for a handful of cart items.
      for (const row of ledgerRows) {
        await ledger.record(row);
      }

      /* -------------------- INVOICE (safe — purchases already saved) -------------------- */
      try {
        if (purchases.length > 0 && req.user.email) {
          const invoiceNo = `INV-${purchases[0]._id}`;
          const date = new Date().toLocaleDateString("en-GB");

          const items = purchases.map((purchase) => ({
            title: purchase.promptSnapshot?.title || "Prompt",
            price: Number(purchase.pricePaid || 0),
          }));
          const subtotal = items.reduce((s, it) => s + it.price, 0);
          // GST off — see services/invoice.service.js for why.
          // const gst = +(subtotal * 0.18).toFixed(2);
          const gst = 0;
          const total = +subtotal.toFixed(2);

          const logoPath = path.join(__dirname, "../assets/icons/Tokun.png");
          const logoBase64 = fs.existsSync(logoPath)
            ? `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`
            : "";

        /* One checkout, one payment, several purchases.

           So the product-level rows only make sense when the cart held a single
           item; with three, "Project: <one of them>" would be worse than
           saying nothing, and the items table above already lists all three.
           The payment rows are the same either way — it was one payment. */
        const payment = await fetchPaymentDetails(purchases[0].razorpayPaymentId);
        const single = purchases.length === 1 ? purchases[0] : null;
        const details = invoiceDetailRows({
          payment,
          orderId: single ? String(single._id) : "",
          orderKind: "prompt",
          projectTitle: single
            ? single.promptSnapshot?.title || "Product"
            : `${purchases.length} products`,
          currencyAmount: `${payment.currency || "INR"} ${subtotal.toFixed(2)}`,
          purchasedAt: purchases[0].purchasedAt || purchases[0].createdAt,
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
        // Invoice fail hone pe bhi checkout success hi return karo
        console.error("⚠️ Cart invoice/email failed (checkout still success):", invoiceErr.message);
      }

      /* One "you made a sale" email per seller in the cart.
         A cart can pay several creators at once, and each of them owns exactly
         one line of it — so the email is per purchase, not per checkout, and
         carries only that creator's own numbers. Sequential rather than
         Promise.all: this is already off the response path, and a burst of
         parallel SMTP connections to Gmail is how you get rate-limited. */
      for (const purchase of purchases) {
        try {
          const prompt = await Prompt.findById(purchase.prompt).select("title userId");
          if (!prompt?.userId) continue;

          // `user` (lowercase) is this file's import of the User MODEL — see the
          // requires at the top. Not to be confused with req.user, the buyer.
          const seller = await user.findById(prompt.userId).select("name email");
          if (!seller?.email) continue;

          await sendPromptSoldEmail({
            to: seller.email,
            sellerName: seller.name,
            productTitle: prompt.title || purchase.promptSnapshot?.title,
            buyerName: req.user.name,
            salePrice: purchase.pricePaid,
            platformCut: purchase.platformCommission,
            netEarning:
              Number(purchase.pricePaid || 0) - Number(purchase.platformCommission || 0),
            soldAt: purchase.purchasedAt,
            /* Per purchase, not per checkout — so the id on the sale email is
               the same one the buyer's refund request would later quote. */
            orderId: String(purchase._id),
          });
        } catch (sellerMailErr) {
          console.error(
            `⚠️ Seller sale email failed for purchase ${purchase._id} (sale unaffected):`,
            sellerMailErr.message
          );
        }
      }
    } // ── end settleAfterCheckout ──
  } catch (err) {
    console.error("Cart verify error:", err);
    // Already answered — see settleAfterCheckout above.
    if (res.headersSent) return;
    res.status(500).json({ success: false, error: "server_error" });
  }
});

module.exports=router;

//68d3837b193561fe32c38957 paid 100
//68d3856b193561fe32c38978 free
//68d3858d193561fe32c3897e exclusive