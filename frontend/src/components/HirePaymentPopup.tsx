import { X } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { withTokunBranding } from "@/lib/razorpayTheme";
import { ensureRazorpay } from "@/lib/razorpayCheckout";
import { pushGtmPurchase } from "@/lib/gtm";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

/* Kept as a thin wrapper rather than replacing every call below: this one
   resolved `false` on failure where the others rejected, and the callers are
   written around that. See src/lib/razorpayCheckout.ts. */
function loadRazorpayScript() {
  return ensureRazorpay().then(
    () => true,
    () => false
  );
}

export default function HirePaymentPopup({
  open,
  onClose,
  notification,
  token,
  onPaid,
}: {
  open: boolean;
  onClose: () => void;
  notification: any;
  token?: string;
  onPaid?: () => void;
}) {
  if (!open || !notification) return null;

  const dealId =
    typeof notification.hireDealId === "object"
      ? notification.hireDealId?._id
      : notification.hireDealId;

  const amount = Number(notification.amount || notification.meta?.amount || 0);

  const makePayment = async () => {
    try {
      if (!token) {
        toast({
          title: "Login required",
          description: "Please log in again.",
        });
        return;
      }

      if (!dealId) {
        toast({
          title: "Deal not found",
          description: "Could not start payment.",
        });
        return;
      }

      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded) {
        toast({
          title: "Payment failed",
          description: "Razorpay SDK could not load.",
        });
        return;
      }

      const res = await fetch(`${API_BASE}/api/hire/${dealId}/create-payment-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "NDA_NOT_SIGNED") {
          toast({
            title: "Sign the NDA first",
            description: data.message || "Both parties must sign the NDA before payment can be made.",
          });
          return;
        }
        // The freelancer's payout account is re-checked here, so this can also
        // be "payout_account_not_active" — whose `message` says what's wrong.
        throw new Error(data.message || data.error || "Failed to create payment order");
      }

      const options = {
        key: data.key,
        amount: data.order.amount,
        currency: data.order.currency,
        description: notification.meta?.title || "Hire Payment",
        order_id: data.order.id,

        handler: async function (response: any) {
          const verifyRes = await fetch(`${API_BASE}/api/hire/${dealId}/verify-payment`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json();

          if (!verifyRes.ok || !verifyData.success) {
            throw new Error(verifyData.error || "Payment verification failed");
          }

          pushGtmPurchase({
            transactionId: String(data.order.id),
            value: Number(data.order.amount || 0) / 100,
            itemName: String(notification.meta?.title || "Hire payment"),
            itemCategory: "hire",
          });

          toast({
            title: "Payment successful",
            description: "Amount is now safely held by Tokun.",
          });

          onPaid?.();
          onClose();
        },

        modal: {
          ondismiss: function () {
            console.log("Razorpay popup closed");
          },
        },

      };

      const razorpay = new (window as any).Razorpay(withTokunBranding(options));
      razorpay.open();
    } catch (err: any) {
      toast({
        title: "Payment failed",
        description: err.message || "Something went wrong.",
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg rounded-3xl bg-[#111827] border border-white/10 shadow-2xl p-6 text-white">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
        >
          <X size={18} />
        </button>

        <div className="mb-5">
          <div className="text-sm text-white/60">Hire Accepted</div>
          <h2 className="text-2xl font-semibold mt-1">
            {notification.meta?.title || "Hire Payment Required"}
          </h2>
        </div>

        <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
          <div className="flex justify-between gap-4">
            <span className="text-white/60">Creator</span>
            <span className="font-medium text-right">
              {notification.meta?.freelancerName ||
                notification.senderName ||
                "Creator"}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-white/60">Email</span>
            <span className="font-medium text-right">
              {notification.meta?.freelancerEmail ||
                notification.senderEmail ||
                "-"}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-white/60">Amount</span>
            <span className="font-semibold text-right">
              ₹{amount.toLocaleString("en-IN")}
            </span>
          </div>

          {notification.meta?.deliveryDate && (
            <div className="flex justify-between gap-4">
              <span className="text-white/60">Delivery Date</span>
              <span className="font-medium text-right">
                {new Date(notification.meta.deliveryDate).toLocaleDateString("en-IN")}
              </span>
            </div>
          )}

          <div className="flex justify-between gap-4">
            <span className="text-white/60">Status</span>
            <span className="font-medium text-yellow-300">
              Waiting for payment
            </span>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-blue-500/10 border border-blue-400/20 p-4 text-sm text-white/75">
          Payment Tokun ke paas safely hold rahegi. Work complete hone ke baad hi creator ko release hogi.
        </div>

        <button
          onClick={makePayment}
          className="mt-6 w-full h-12 rounded-xl font-semibold text-white bg-gradient-to-r from-[#FF14EF] to-[#1A73E8]"
        >
          Make Payment
        </button>
      </div>
    </div>
  );
}