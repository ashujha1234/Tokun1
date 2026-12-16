// models/Cart.js
const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema(
  {
    prompt: { type: mongoose.Schema.Types.ObjectId, ref: "Prompt", required: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/* What one checkout actually charged for, frozen at the moment its Razorpay
   order was created. /verify grants exactly these lines and nothing else — the
   live cart can change after payment (swap a listing for a same-priced one,
   add more), and the order's notes carry no item list to check it against.
   The figures are the split checkout priced each line at, so a seller editing
   their price mid-payment cannot change what the buyer is recorded as paying. */
const checkoutLineSchema = new mongoose.Schema(
  {
    prompt: { type: mongoose.Schema.Types.ObjectId, ref: "Prompt", required: true },
    buyerPays: { type: Number, default: 0 },
    listPrice: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    platformFeeGst: { type: Number, default: 0 },
    sellerFee: { type: Number, default: 0 },
    sellerNet: { type: Number, default: 0 },
    platformCut: { type: Number, default: 0 },
  },
  { _id: false }
);

const checkoutSnapshotSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true },
    items: [checkoutLineSchema],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: [cartItemSchema],
    /* One per Razorpay order this cart has opened, newest last. Several are
       kept (capped at checkout) because a buyer can open checkout, close it and
       open it again — and still pay the first order from the other tab. */
    checkoutSnapshots: { type: [checkoutSnapshotSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cart", cartSchema);
