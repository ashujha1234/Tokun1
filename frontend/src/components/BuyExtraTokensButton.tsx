import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/components/ui/use-toast";
import { ensureRazorpay } from "@/lib/razorpayCheckout";
import { withTokunBranding } from "@/lib/razorpayTheme";
import { pushGtmPurchase } from "@/lib/gtm";

const API_BASE =
  ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "";

const GRAD = "linear-gradient(270deg, #FF14EF 0%, #1A73E8 100%)";

/* Server error codes → what the buyer can do about them. */
const ERRORS: Record<string, string> = {
  pro_plan_required: "Extra tokens are available on an active Pro plan.",
  enterprise_plan_required: "Your organization needs an active Enterprise plan to buy extra tokens.",
  not_org_owner: "Only the organization owner can buy extra tokens.",
  ask_org_owner: "Ask your organization owner to buy extra tokens for the team.",
};

/**
 * One-off token bundle on top of the current plan — the "Extra Tokens" row on
 * the pricing page. Bundle size and price are decided by the server
 * (server/config/plans.js); `label` is only what the button says.
 */
export default function BuyExtraTokensButton({ label }: { label: string }) {
  const { user, token, refreshQuota } = useAuth() as any;
  const [busy, setBusy] = useState(false);

  const buy = async () => {
    if (busy || !token) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/plans/subscribe/order/create/extra-tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: "{}",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        toast({
          title: "Couldn't start the purchase",
          description: data?.message || ERRORS[data?.error] || "Please try again in a moment.",
        });
        return;
      }

      await ensureRazorpay();
      const paid = await new Promise<any>((resolve, reject) => {
        const rzp = new (window as any).Razorpay(
          withTokunBranding({
            key: data.key,
            order_id: data.order.id,
            description: `Extra tokens (${Number(data.tokens).toLocaleString("en-IN")})`,
            prefill: {
              ...(user?.name ? { name: user.name } : {}),
              ...(user?.email ? { email: user.email } : {}),
            },
            notes: data.order.notes || {},
            handler: resolve,
            modal: { ondismiss: () => reject(new Error("checkout_dismissed")) },
          })
        );
        rzp.open();
      });

      const vres = await fetch(`${API_BASE}/api/plans/subscribe/verify/verifypayment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: paid.razorpay_payment_id,
          orderId: paid.razorpay_order_id,
          signature: paid.razorpay_signature,
        }),
      });
      const vdata = await vres.json().catch(() => ({}));
      if (!vres.ok || !vdata?.success) {
        toast({
          title: "Payment received, tokens pending",
          description: "We couldn't confirm it just now. Refresh in a minute, or contact support if they don't appear.",
        });
        return;
      }

      pushGtmPurchase({
        transactionId: String(data.order.id),
        value: Number(data.order.amount || 0) / 100,
        itemName: "Extra tokens",
        itemCategory: "extra_tokens",
      });
      refreshQuota?.()?.catch?.(() => {});
      toast({
        title: "Extra tokens added",
        description: `${Number(vdata.added || data.tokens).toLocaleString("en-IN")} tokens are ready to use.`,
      });
    } catch (err: any) {
      if (err?.message !== "checkout_dismissed") {
        toast({ title: "Couldn't complete the purchase", description: "Please try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={buy}
      disabled={busy}
      className="h-10 rounded-full px-5 text-[13px] font-semibold text-white transition disabled:opacity-60"
      style={{ background: GRAD }}
    >
      {busy ? "Opening checkout…" : label}
    </button>
  );
}
