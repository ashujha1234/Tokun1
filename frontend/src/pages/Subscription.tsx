



// // src/pages/Subscription.tsx
// import { useMemo, useState } from "react";
// import Header from "@/components/Header";
// import Footer from "@/components/Footer";
// import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";
// import { Switch } from "@/components/ui/switch";
// import { Check, X } from "lucide-react";
// import { useAuth } from "@/contexts/AuthContext";
// type PlanKey = "Free" | "Pro" | "Enterprise";
// type ServerPlanKey = "free" | "pro";     // server supports only these now
// type BillingCycle = "monthly" | "yearly";

// const API_BASE =
//   ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "";

// const CREATE_USER_ORDER_URL = API_BASE
//   ? `${API_BASE}/api/plans/subscribe/order/create/user`
//   : `/api/plans/subscribe/order/create/user`;

// const VERIFY_USER_PAYMENT_URL = API_BASE
//   ? `${API_BASE}/api/plans/subscribe/verify/verifypayment`
//   : `/api/plans/subscribe/verify/verifypayment`;


// const VERIFY_ORG_PAYMENT_URL = VERIFY_USER_PAYMENT_URL; // same endpoint
// const CREATE_ORG_ORDER_URL = API_BASE
//   ? `${API_BASE}/api/plans/subscribe/order/create/org`
//   : `/api/plans/subscribe/order/create/org`;




// // map UI → server params
// const toServerPlanKey = (ui: PlanKey): ServerPlanKey | null =>
//   ui === "Free" ? "free" : ui === "Pro" ? "pro" : null;
// const toBillingCycle = (annual: boolean): BillingCycle => (annual ? "yearly" : "monthly");

// const getAuthToken = () =>
//   localStorage.getItem("auth_token") ||
//   sessionStorage.getItem("auth_token") ||
//   localStorage.getItem("token") ||
//   sessionStorage.getItem("token") ||
//   "";







// // theme/visual constants
// const GRAD = "linear-gradient(270deg, #FF14EF 0%, #1A73E8 100%)";
// const SELECTED_CARD_BG =
//   "linear-gradient(180deg, rgba(255, 20, 239, 0.5) 0%, rgba(26, 115, 232, 0.5) 100%)";

// const INR = (n: number) =>
//   new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 0,
//   }).format(n);

// export default function Subscription() {
//   const { user, isReady } = useAuth();
//   const [annual, setAnnual] = useState(false);
//   const [selected, setSelected] = useState<PlanKey>("Pro");
//   const [creating, setCreating] = useState(false);

//   const prices = { Free: 0, Pro: 799, Enterprise: 7999 } as const;
//   const tokens = { Free: "5,000", Pro: "100,000", Enterprise: "1,000,000" } as const;



// const orgId = user?.orgId || null; // ✅ use context

// const note = annual ? "Billed yearly (Save up to 20%)" : undefined;


//   if (!isReady) {
//     return <div className="min-h-screen bg-[#07080A] text-white">Loading…</div>;
//   }


//   const priceFor = (p: PlanKey) => {
//     const m = prices[p];
//     const v = annual ? Math.round(m * 0.8) : m;
//     return `${INR(v)}/month`;
//   };





//   // const note = useMemo(() => (annual ? "Billed yearly (Save up to 20%)" : undefined), [annual]);

//   // ---------------- Razorpay helpers ----------------
//   const ensureRazorpay = () =>
//     new Promise<void>((resolve, reject) => {
//       if ((window as any).Razorpay) return resolve();
//       const s = document.createElement("script");
//       s.src = "https://checkout.razorpay.com/v1/checkout.js";
//       s.onload = () => resolve();
//       s.onerror = () => reject(new Error("razorpay_script_load_failed"));
//       document.body.appendChild(s);
//     });


//   function openCheckout({ key, order }: { key: string; order: any }) {
//     return new Promise<{
//       razorpay_payment_id: string;
//       razorpay_order_id: string;
//       razorpay_signature: string;
//     }>((resolve, reject) => {
//       const rzp = new (window as any).Razorpay({
//         key,
//         order_id: order.id,
//         name: "Tokun.world",
//         description: "Subscription Payment",
//         prefill: { name: "Static User", email: "user@example.com", contact: "9999999999" },
//         notes: order.notes || {},
//         handler: (response: any) => {
//           console.log("[Subscribe] ✔ Checkout success handler:", response);
//           resolve(response);
//         },
//         modal: { ondismiss: () => reject(new Error("checkout_dismissed")) },
//       });
//       rzp.open();
//     });
//   }

//   async function verifyUserPayment(payload: {
//     razorpay_payment_id: string;
//     razorpay_order_id: string;
//     razorpay_signature: string;
//   }) {
//     console.groupCollapsed(
//       "%c[Subscribe] POST → /api/plans/subscribe/verify/verifypayment",
//       "color:#60a5fa;font-weight:700;"
//     );
//     console.log("[Subscribe] URL:", VERIFY_USER_PAYMENT_URL);
//     console.log("[Subscribe] Payload:", payload);

//     const res = await fetch(VERIFY_USER_PAYMENT_URL, {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify({
//         paymentId: payload.razorpay_payment_id,
//         orderId: payload.razorpay_order_id,
//         signature: payload.razorpay_signature,
//       }),
//       credentials: "include",
//     });

//     console.log("[Subscribe] HTTP:", res.status, res.statusText);
//     const raw = await res.text();
//     console.log("[Subscribe] Raw body:", raw);

//     let data: any = {};
//     try {
//       data = JSON.parse(raw);
//     } catch (e) {
//       console.warn("[Subscribe] JSON parse failed:", e);
//     }

//     if (!res.ok || !data.success) {
//       const code = data?.error || `http_${res.status}`;
//       console.error("[Subscribe] ❌ VERIFY FAILED:", code);
//       console.groupEnd();
//       throw new Error(code);
//     }

//     console.log("%c[Subscribe] ✅ VERIFY SUCCESS", "color:#22c55e;font-weight:700;");
//     console.log(
//       "[Subscribe] Plan:",
//       data.plan,
//       "Cycle:",
//       data.billingCycle,
//       "currentPeriodEnd:",
//       data.currentPeriodEnd
//     );
//     if (data.subscriptionPeriod) console.log("[Subscribe] Period:", data.subscriptionPeriod);
//     console.groupEnd();

//     return data;
//   }

//   // ---------------- Create → Checkout → Verify (IND only) ----------------
//   const startPurchase = async () => {
//     const planKey = toServerPlanKey(selected);
//     if (!planKey) {
//       console.warn("[Subscribe] Enterprise not supported here. Handle separately.");
//       return;
//     }

//     setCreating(true);
//     try {
//       // 1) Create order
//       const headers: Record<string, string> = { "Content-Type": "application/json" };
//       const token = getAuthToken();
//       if (token) headers.Authorization = `Bearer ${token}`;

//       console.groupCollapsed(
//         "%c[Subscribe] POST → /api/plans/subscribe/order/create/user",
//         "color:#60a5fa;font-weight:700;"
//       );
//       console.log("[Subscribe] URL:", CREATE_USER_ORDER_URL);
//       console.log("[Subscribe] Headers:", { ...headers, Authorization: headers.Authorization ? "Bearer <present>" : "—" });
//       console.log("[Subscribe] Payload:", { planKey, billingCycle: toBillingCycle(annual) });

//       const res = await fetch(CREATE_USER_ORDER_URL, {
//         method: "POST",
//         headers,
//         body: JSON.stringify({ planKey, billingCycle: toBillingCycle(annual) }),
//         credentials: "include",
//       });

//       console.log("[Subscribe] HTTP:", res.status, res.statusText);
//       const raw = await res.text();
//       console.log("[Subscribe] Raw body:", raw);
//       let data: any = {};
//       try {
//         data = JSON.parse(raw);
//       } catch (e) {
//         console.warn("[Subscribe] JSON parse failed:", e);
//       }
//       console.groupEnd();

//       if (!res.ok || !data.success) {
//         const code = data?.error || `http_${res.status}`;
//         console.error("[Subscribe] ❌ CREATE FAILED:", code);
//         return;
//       }

//       // 2) Free plan = short-circuit (no payment)
//       if (data?.free === true || data?.message === "no_payment_required") {
//         console.log(
//           "%c[Subscribe] ✅ FREE plan activated / renewal - no payment required",
//           "color:#22c55e;font-weight:700;"
//         );
//         return;
//       }

//       // 3) Paid plan: open Razorpay
//       await ensureRazorpay();
//       const checkoutRes = await openCheckout({ key: data.key, order: data.order });

//       // 4) Verify payment
//       await verifyUserPayment(checkoutRes);

//       console.log("%c[Subscribe] 🎉 IND purchase complete", "color:#22c55e;font-weight:700;");
//     } catch (e: any) {
//       console.error("[Subscribe] ❌ FLOW FAILED:", e?.message || e);
//     } finally {
//       setCreating(false);
//     }
//   };



// // const ENTERPRISE_PLAN_KEY = "enterprise" as const;
// const ENTERPRISE_PLAN_KEY = "enterprise" as const;
// const startEnterprisePurchase = async () => {
//   const token = getAuthToken();
//   if (!token) {
//     console.warn("[Subscribe/ORG] No auth token found.");
//     return;
//   }
//   const orgId = user?.orgId || null;
//   if (!orgId) {
//     alert("We couldn’t find your Organization ID. Please log in as the org owner.");
//     return;
//   }

//   setCreating(true);
//   try {
//     // 1) create order
//     const res = await fetch(CREATE_ORG_ORDER_URL, {
//       method: "POST",
//       headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
//       body: JSON.stringify({ orgId, billingCycle: toBillingCycle(annual), planKey: "enterprise" }),
//       credentials: "include",
//     });
//     const data = await res.json();
//     if (!res.ok || !data?.success) {
//       alert(`Unable to start enterprise checkout: ${data?.error || res.status}`);
//       return;
//     }

//     // 2) checkout
//     await ensureRazorpay();
//     const checkoutRes = await openCheckout({ key: data.key, order: data.order });

//     // 3) verify (activates org plan)
//     const vRes = await fetch(VERIFY_ORG_PAYMENT_URL, {
//       method: "POST",
//       headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
//       body: JSON.stringify({
//         paymentId: checkoutRes.razorpay_payment_id,
//         orderId: checkoutRes.razorpay_order_id,
//         signature: checkoutRes.razorpay_signature,
//       }),
//       credentials: "include",
//     });
//     const vJson = await vRes.json();
//     if (!vRes.ok || !vJson?.success) {
//       alert(`Verification failed: ${vJson?.error || vRes.status}`);
//       return;
//     }

//     console.log("[Subscribe/ORG] ✅ verify success:", vJson);

//     // (optional) refetch /me and/or /org/:id to update UI with plan & tokens
//   } catch (e: any) {
//     console.error("[Subscribe/ORG] ❌ FLOW FAILED:", e?.message || e);
//     alert(`Enterprise purchase failed: ${e?.message || "unexpected_error"}`);
//   } finally {
//     setCreating(false);
//   }
// };










//  return (
//   <div className="min-h-screen bg-[#07080A] text-white">
//     <Header />

//     <main className="container mx-auto max-w-[1100px] px-4 pt-28 pb-14">
      
//       {/* Title */}
//       <div className="text-center max-w-[780px] mx-auto space-y-3">
//         <h1 className='font-["Inter"] font-semibold text-[22px] sm:text-[26px] leading-tight'>
//           Flexible Subscription Plans for Every Need
//         </h1>

//         <p className='font-["Inter"] text-[13px] text-white/80'>
//           Select the plan that perfectly fits your tokun optimization goals.
//         </p>
//       </div>

//       {/* Billing toggle */}
//       <div className="mt-8 mb-10 flex items-center justify-center gap-4 sm:gap-6 text-[12px]">
//         <span className="leading-none">Billed monthly</span>

//         <Switch
//           id="billing"
//           checked={annual}
//           onCheckedChange={setAnnual}
//           className={[
//             "relative inline-flex h-5 w-9 rounded-full border border-white/20 transition-colors",
//             "data-[state=checked]:border-transparent",
//             "[&>span]:pointer-events-none [&>span]:block [&>span]:h-4 [&>span]:w-4 [&>span]:rounded-full [&>span]:bg-white [&>span]:transition-transform",
//             "[&>span]:translate-x-0.5 data-[state=checked]:[&>span]:translate-x-[18px]",
//           ].join(" ")}
//           style={annual ? { background: GRAD } : { background: "#17171A" }}
//         />

//         <span className="leading-none">
//           Billed yearly <span>(Save up to 20%)</span>
//         </span>
//       </div>

//       {/* Cards */}
//       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-x-2 lg:gap-y-4 justify-items-center">

//         <PlanCard
//           selected={selected === "Free"}
//           onSelect={() => setSelected("Free")}
//           onChoose={() => {
//             if (!creating) setSelected("Free");
//             startPurchase();
//           }}
//           title="Free"
//           subtitle="(Individuals)"
//           price={priceFor("Free")}
//           tokens={tokens.Free}
//           extras={[{ label: "Extra Tokens Feature", value: "No" }]}
//         />

//         <PlanCard
//           selected={selected === "Pro"}
//           onSelect={() => setSelected("Pro")}
//           onChoose={() => {
//             if (!creating) setSelected("Pro");
//             startPurchase();
//           }}
//           title="Pro"
//           subtitle="(Individuals)"
//           price={priceFor("Pro")}
//           tokens={tokens.Pro}
//           highlight="Most Popular"
//           extras={[
//             { label: "Extra Tokens Feature", value: "Yes" },
//             { label: "No. of Extra Tokens", value: "50,000" },
//             { label: "Extra Token Price", value: "₹200" },
//           ]}
//         />

//         <PlanCard
//           selected={selected === "Enterprise"}
//           onSelect={() => setSelected("Enterprise")}
//           onChoose={() => {
//             if (!creating) setSelected("Enterprise");
//             startEnterprisePurchase();
//           }}
//           title="Enterprise"
//           subtitle="(Organization)"
//           price={priceFor("Enterprise")}
//           tokens={tokens.Enterprise}
//           extras={[
//             { label: "Extra Tokens Feature", value: "Yes" },
//             { label: "No. of Extra Tokens", value: "100,000" },
//             { label: "Extra Token Price", value: "₹199" },
//           ]}
//         />

//       </div>

//       {/* Comparison Table */}
//       <ComparisonTable />

//       <p className='text-center text-[11px] mt-8 font-["Inter"] leading-[1] text-white/70'>
//         {note ?? " "}
//       </p>

//     </main>

//     <Footer />
//   </div>
// );


// /* -------------------- Plan Card -------------------- */

// function PlanCard({
//   selected,
//   onSelect,
//   onChoose,
//   title,
//   subtitle,
//   price,
//   tokens,
//   extras,
//   highlight,
// }) {
//   const [amount, per] = price.split("/");

//   return (
//     <Card
//       onClick={onSelect}
//       className="relative cursor-pointer flex flex-col w-[250px] h-[400px]"
//       style={{
//         borderRadius: 16,
//         border: "1px solid #35343C",
//         background: selected ? SELECTED_CARD_BG : "#0D0D0E",
//         color: "#FFFFFF",
//       }}
//     >
//       {highlight && (
//         <div
//           className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full text-[10px] font-medium border border-white/25"
//           style={{ background: GRAD, color: "#fff" }}
//         >
//           {highlight}
//         </div>
//       )}

//       <CardHeader className="pt-5 pb-2">
//         <div className="space-y-3">
//           <CardTitle className='text-center font-["Inter"] font-semibold text-[32px] leading-[1]'>
//             {title}
//           </CardTitle>

//           <div className='text-center font-["Inter"] text-[12px] leading-[1]'>
//             {subtitle}
//           </div>

//           <div className="text-center mt-6">
//             <span className='font-["Inter"] font-semibold text-[28px] leading-[1]'>
//               {amount}
//             </span>

//             <span className='ml-1 align-middle font-["Inter"] font-normal text-[16px] leading-[1]'>
//               /{per}
//             </span>
//           </div>
//         </div>
//       </CardHeader>

//       <CardContent className="flex-1 flex items-center justify-center">
//         <div className="w-[220px] mx-auto">
          
//           <div className='text-center font-["Inter"] text-[16px] leading-[1] whitespace-nowrap'>
//             Monthly Tokens: {tokens}
//           </div>

//           <ul className="mt-4 space-y-2 mx-auto">
//             {extras.map((e) => {
//               const negative = e.value === "No" || e.value === "—";

//               return (
//                 <li
//                   key={e.label}
//                   className="grid grid-cols-[16px_max-content_8px_1fr] gap-x-2 items-center"
//                 >
//                   {negative ? (
//                     <X className="h-[14px] w-[14px]" />
//                   ) : (
//                     <Check className="h-[14px] w-[14px]" />
//                   )}

//                   <span className='font-["Inter"] text-[12px] leading-[1]'>
//                     {e.label}
//                   </span>

//                   <span className='font-["Inter"] text-[12px] leading-[1]'>
//                     :
//                   </span>

//                   <span className='font-["Inter"] text-[12px] leading-[1] font-medium'>
//                     {e.value}
//                   </span>
//                 </li>
//               );
//             })}
//           </ul>
//         </div>
//       </CardContent>

//       <CardFooter className="pt-3 pb-5 flex justify-center">
//         <Button
//           onClick={(e) => {
//             e.stopPropagation();
//             onChoose();
//           }}
//           className='font-["Inter"] text-[16px] w-[200px] h-[50px] rounded-[6px]'
//           style={
//             selected
//               ? { background: GRAD, border: "1px solid #FFFFFF", color: "#fff" }
//               : { background: "transparent", border: "1px solid #FFFFFF", color: "#fff" }
//           }
//           variant="ghost"
//         >
//           Choose Plan
//         </Button>
//       </CardFooter>
//     </Card>
//   );
// }


// /* -------------------- Comparison table -------------------- */

// function ComparisonTable() {

//   type Cell = boolean | string | JSX.Element;

//   const cell = (v: Cell) => {
//     if (typeof v === "boolean") {
//       return v
//         ? <Check className="inline-block h-4 w-4" />
//         : <X className="inline-block h-4 w-4" />;
//     }
//     return v;
//   };

//   const checkText = (text: string) => (
//     <span className='inline-flex items-center justify-center gap-1 text-[11px] font-["Inter"]'>
//       <Check className="h-4 w-4" />
//       <span>{text}</span>
//     </span>
//   );

//   const row = (label: string, free: Cell, pro: Cell, ent: Cell) => (
//     <tr className="border-t border-white/10">
//       <td className='py-3 pr-4 text-left text-[12px] font-["Inter"] whitespace-nowrap'>
//         {label}
//       </td>

//       <td className="py-3 text-center">{cell(free)}</td>
//       <td className="py-3 text-center">{cell(pro)}</td>
//       <td className="py-3 text-center">{cell(ent)}</td>
//     </tr>
//   );

//   return (
//     <div className="mt-10 overflow-x-auto">
//       <table className="w-full min-w-[650px] text-center text-sm text-white">

//         <thead>
//           <tr className='text-[14px] font-["Inter"]'>
//             <th className="text-left font-normal"></th>
//             <th className="font-normal">Free</th>
//             <th className="font-normal">Pro</th>
//             <th className="font-normal">Enterprise</th>
//           </tr>
//         </thead>

//         <tbody>

//           {row("Basic Access to AI Tools (SmartGen, Prompt Optimizer)", true, true, true)}
//           {row("Chat Support", false, true, true)}
//           {row("Email Support", true, true, true)}
//           {row("Team Features", false, false, true)}

//           {row(
//             "No. of Team Members",
//             <X className="inline-block h-4 w-4" />,
//             <X className="inline-block h-4 w-4" />,
//             <Check className="inline-block h-4 w-4" />
//           )}

//           {row(
//             "History",
//             <span className='text-[11px]'>(up to 5 entries)</span>,
//             <span className='text-[11px]'>(unlimited entries)</span>,
//             <span className='text-[11px]'>(unlimited entries)</span>
//           )}

//           {row(
//             "Token Usage (Counted monthly only)",
//             <span className='text-[11px]'>(section-wise)</span>,
//             <span className='text-[11px]'>(section-wise)</span>,
//             <span className='text-[11px]'>(section-wise)</span>
//           )}

//           {row(
//             "Extra Tokens Feature",
//             false,
//             checkText("Extra Tokens: 50,000  Price: ₹200"),
//             checkText("Extra Tokens: 100,000  Price: ₹199")
//           )}

//           {row(
//             "Phone Support",
//             <span className='text-[11px]'>9:00–18:00, MON–SUN</span>,
//             <span className='text-[11px]'>9:00–18:00, MON–SUN</span>,
//             <span className='text-[11px]'>24/7 Dedicated Support</span>
//           )}

//         </tbody>
//       </table>
//     </div>
//   );
// }
// }




// src/pages/Subscription.tsx
import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Check, Minus, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { withTokunBranding } from "@/lib/razorpayTheme";
/* Every failure on this page used to be a window.alert — a white OS box on a
   dark page, blocking the tab, and looking like it came from the browser rather
   than from Tokun. The rest of the app reports outcomes with this toast; the
   pricing page was the one place that didn't. */
import { toast } from "@/components/ui/use-toast";
import { ensureRazorpay } from "@/lib/razorpayCheckout";
import { pushGtmPurchase } from "@/lib/gtm";

type PlanKey = "Free" | "Pro" | "Enterprise";
type ServerPlanKey = "free" | "pro";
type BillingCycle = "monthly" | "yearly";

const API_BASE =
  ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "";

const CREATE_USER_ORDER_URL = API_BASE
  ? `${API_BASE}/api/plans/subscribe/order/create/user`
  : `/api/plans/subscribe/order/create/user`;

const VERIFY_USER_PAYMENT_URL = API_BASE
  ? `${API_BASE}/api/plans/subscribe/verify/verifypayment`
  : `/api/plans/subscribe/verify/verifypayment`;

const VERIFY_ORG_PAYMENT_URL = VERIFY_USER_PAYMENT_URL;

const CREATE_ORG_ORDER_URL = API_BASE
  ? `${API_BASE}/api/plans/subscribe/order/create/org`
  : `/api/plans/subscribe/order/create/org`;

const toServerPlanKey = (ui: PlanKey): ServerPlanKey | null =>
  ui === "Free" ? "free" : ui === "Pro" ? "pro" : null;

const toBillingCycle = (annual: boolean): BillingCycle => (annual ? "yearly" : "monthly");

const getAuthToken = () =>
  localStorage.getItem("auth_token") ||
  sessionStorage.getItem("auth_token") ||
  localStorage.getItem("token") ||
  sessionStorage.getItem("token") ||
  "";

const GRAD = "linear-gradient(270deg, #FF14EF 0%, #1A73E8 100%)";

/* Server's yearly rule (server/config/plans.js priceFor): 12 months less 20%,
   rounded once on the year. The per-month figure is derived from that total so
   the two numbers on a card can never disagree. */
const YEARLY_DISCOUNT = 0.2;

/* The selected card's fill — the brand gradient at half strength, laid over
   the card's dark base so it reads the same on any page background. */
const SELECTED_CARD_BG =
  "linear-gradient(180deg, rgba(255, 20, 239, 0.5) 0%, rgba(26, 115, 232, 0.5) 100%), #0B0B0E";

const INR = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

export default function Subscription() {
  const { user, isReady, persistAuth, refreshQuota } = useAuth();

  /* The plan this account is actually on — as a key, so the cards can compare
     against it rather than just print it. Without this, the plan you had just
     paid for still showed an inviting "Choose Plan" that reopened checkout. */
  const currentPlanKey: PlanKey = (() => {
    const raw = String((user as any)?.plan || "free").toLowerCase();
    if (raw.startsWith("pro")) return "Pro";
    if (raw.startsWith("enter")) return "Enterprise";
    return "Free";
  })();

  /* What a card's button says and whether it does anything.

       the plan you're on  → says so, does nothing
       Free, from a paid plan
                           → not a purchase at all. Downgrading happens by
                             letting the paid plan lapse, so "Choose Plan" here
                             was an offer we can't honour — and pressing it
                             started a ₹0 checkout that announced a free plan
                             had been "activated" when nothing had changed.
       anything else       → a real upgrade */
  const ctaFor = (plan: PlanKey) => {
    // Only a signed-in account has a plan; a visitor would otherwise be told Free is theirs.
    if (user && plan === currentPlanKey) return { ctaLabel: "Current plan", disabled: true, isCurrent: true };
    if (plan === "Free") return { ctaLabel: "Included with every account", disabled: true, isCurrent: false };
    /* Enterprise is billed to an organization: the checkout route is
       /order/create/org and it needs an orgId. A signed-in individual — Pro or
       Free — has none, so this button could only ever get as far as telling them
       so after they pressed it. Said up front instead.

       Only when we KNOW the account can't buy it. A visitor who isn't signed in
       yet is left with a live button, because "no org" isn't established for
       them, and the org path still handles the rest. */
    if (plan === "Enterprise" && user && !(user as any)?.orgId) {
      return { ctaLabel: "Organization plan", disabled: true, isCurrent: false };
    }
    /* The mirror of that rule: an ORGANIZATION account can't buy the individual
       plans. Free and Pro are provisioned per person and billed to a user
       (/order/create/user rejects anything that isn't userType "IND"), so on an
       org account these were two buttons whose only possible outcome was
       "not_individual_account". Enterprise is the org's plan. */
    if (plan !== "Enterprise" && (user as any)?.userType === "ORG") {
      return { ctaLabel: "Individual plan", disabled: true, isCurrent: false };
    }
    return { ctaLabel: "Choose Plan", disabled: false, isCurrent: false };
  };
  const navigate = useNavigate();
  const [annual, setAnnual] = useState(false);
  /* The highlighted card — gradient frame and gradient button. Starts on Pro
     and moves to whichever card is clicked. */
  const [selected, setSelected] = useState<PlanKey>("Pro");
  /* Which card's checkout is in flight, so only that button shows progress
     and none of them can start a second checkout meanwhile. */
  const [creating, setCreating] = useState<PlanKey | null>(null);

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07080A]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-white/70" />
      </div>
    );
  }

  /* What a card prints for its price, for the cycle currently shown. */
  const pricing = (plan: PlanKey) => {
    const monthly = PLAN_META[plan].priceMonthly;
    const yearlyTotal = Math.round(monthly * 12 * (1 - YEARLY_DISCOUNT));
    return {
      monthly,
      perMonth: annual ? Math.round(yearlyTotal / 12) : monthly,
      yearlyTotal,
    };
  };

  // The per-file loader that used to live here is gone — see
  // src/lib/razorpayCheckout.ts for why one shared, race-free loader
  // replaced six subtly different copies.

  function openCheckout({ key, order }: { key: string; order: any }) {
    return new Promise<{
      razorpay_payment_id: string;
      razorpay_order_id: string;
      razorpay_signature: string;
    }>((resolve, reject) => {
      const rzp = new (window as any).Razorpay(withTokunBranding({
        key,
        order_id: order.id,
        description: "Subscription Payment",
        /* No contact here, deliberately. This block used to be three hardcoded
           placeholders — "Static User" / user@example.com / 9999999999 — which
           went out on every real subscription payment and landed on the
           Razorpay payment record. Name and email come from the signed-in
           account; the phone number is left for the payer to type, because we
           don't hold one (there is no phone field on User) and inventing one is
           worse than asking. */
        prefill: {
          ...(user?.name ? { name: user.name } : {}),
          ...(user?.email ? { email: user.email } : {}),
        },
        notes: order.notes || {},
        handler: (response: any) => {
          console.log("[Subscribe] ✔ Checkout success handler:", response);
          resolve(response);
        },
        modal: { ondismiss: () => reject(new Error("checkout_dismissed")) },
      }));

      rzp.open();
    });
  }

  async function verifyUserPayment(payload: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) {
    console.groupCollapsed(
      "%c[Subscribe] POST → /api/plans/subscribe/verify/verifypayment",
      "color:#60a5fa;font-weight:700;"
    );

    console.log("[Subscribe] URL:", VERIFY_USER_PAYMENT_URL);
    console.log("[Subscribe] Payload:", payload);

    const res = await fetch(VERIFY_USER_PAYMENT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentId: payload.razorpay_payment_id,
        orderId: payload.razorpay_order_id,
        signature: payload.razorpay_signature,
      }),
      credentials: "include",
    });

    console.log("[Subscribe] HTTP:", res.status, res.statusText);

    const raw = await res.text();
    console.log("[Subscribe] Raw body:", raw);

    let data: any = {};

    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.warn("[Subscribe] JSON parse failed:", e);
    }

    if (!res.ok || !data.success) {
      const code = data?.error || `http_${res.status}`;
      console.error("[Subscribe] ❌ VERIFY FAILED:", code);
      console.groupEnd();
      throw new Error(code);
    }

    console.log("%c[Subscribe] ✅ VERIFY SUCCESS", "color:#22c55e;font-weight:700;");
    console.log(
      "[Subscribe] Plan:",
      data.plan,
      "Cycle:",
      data.billingCycle,
      "currentPeriodEnd:",
      data.currentPeriodEnd
    );

    if (data.subscriptionPeriod) console.log("[Subscribe] Period:", data.subscriptionPeriod);

    console.groupEnd();

    return data;
  }

  /* What happens the moment a plan is paid for.

     Neither of these used to happen at all: the page logged "purchase
     complete" and left the buyer sitting on the pricing grid, with the auth
     context still holding the plan it had cached at login. So the new plan
     appeared only whenever something else happened to refresh the account —
     the lag you'd see on the subscription page after paying for Pro.

     The verify response is authoritative for plan/cycle/period, so it goes
     into the context first; refreshQuota() then follows with the new token
     allowance, and My Subscription is where the buyer actually wanted to end
     up. */
  const finishPurchase = (verified: any) => {
    const patch: Record<string, any> = {};
    if (verified?.plan) patch.plan = verified.plan;
    if (verified?.billingCycle) patch.billingCycle = verified.billingCycle;
    if (verified?.currentPeriodEnd) patch.currentPeriodEnd = verified.currentPeriodEnd;

    if (Object.keys(patch).length) persistAuth?.({ user: patch as any });

    // Fire and forget — the navigation below doesn't wait on token counts.
    refreshQuota?.()?.catch?.(() => {});

    navigate("/self-dash?tab=subscription");
  };

  const startPurchase = async (plan: PlanKey) => {
    /* The plan comes in as an argument now.

       It used to read `selected`, and every card called
       `setSelected("Pro"); startPurchase();` in the same handler — but
       setSelected is asynchronous, so startPurchase ran against the PREVIOUS
       selection. Press Pro while Free was highlighted and you bought Free. */
    const planKey = toServerPlanKey(plan);

    if (!planKey) {
      console.warn("[Subscribe] Enterprise not supported here. Handle separately.");
      return;
    }

    setCreating(plan);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getAuthToken();

      if (token) headers.Authorization = `Bearer ${token}`;

      console.groupCollapsed(
        "%c[Subscribe] POST → /api/plans/subscribe/order/create/user",
        "color:#60a5fa;font-weight:700;"
      );

      console.log("[Subscribe] URL:", CREATE_USER_ORDER_URL);
      console.log("[Subscribe] Headers:", {
        ...headers,
        Authorization: headers.Authorization ? "Bearer <present>" : "—",
      });
      console.log("[Subscribe] Payload:", {
        planKey,
        billingCycle: toBillingCycle(annual),
      });

      const res = await fetch(CREATE_USER_ORDER_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          planKey,
          billingCycle: toBillingCycle(annual),
        }),
        credentials: "include",
      });

      console.log("[Subscribe] HTTP:", res.status, res.statusText);

      const raw = await res.text();
      console.log("[Subscribe] Raw body:", raw);

      let data: any = {};

      try {
        data = JSON.parse(raw);
      } catch (e) {
        console.warn("[Subscribe] JSON parse failed:", e);
      }

      console.groupEnd();

      if (!res.ok || !data.success) {
        const code = data?.error || `http_${res.status}`;
        console.error("[Subscribe] ❌ CREATE FAILED:", code);
        return;
      }

      if (data?.free === true || data?.message === "no_payment_required") {
        console.log(
          "%c[Subscribe] ✅ FREE plan activated / renewal - no payment required",
          "color:#22c55e;font-weight:700;"
        );
        return;
      }

      await ensureRazorpay();

      const checkoutRes = await openCheckout({
        key: data.key,
        order: data.order,
      });

      const verified = await verifyUserPayment(checkoutRes);

      // verifyUserPayment throws on failure, so this is a confirmed payment.
      pushGtmPurchase({
        transactionId: String(data.order?.id || checkoutRes.razorpay_order_id),
        value: Number(data.order?.amount || 0) / 100,
        itemName: `${plan} plan`,
        itemCategory: "subscription",
        planName: planKey,
      });

      console.log("%c[Subscribe] 🎉 IND purchase complete", "color:#22c55e;font-weight:700;");

      finishPurchase(verified);
    } catch (e: any) {
      console.error("[Subscribe] ❌ FLOW FAILED:", e?.message || e);
    } finally {
      setCreating(null);
    }
  };

  const ENTERPRISE_PLAN_KEY = "enterprise" as const;

  const startEnterprisePurchase = async () => {
    const token = getAuthToken();

    if (!token) {
      console.warn("[Subscribe/ORG] No auth token found.");
      return;
    }

    const orgId = user?.orgId || null;

    if (!orgId) {
      /* An individual pressing Enterprise, which is the common case rather than
         an error: the plan is billed to an organization, so there is nothing to
         charge. Says what to do about it instead of naming a missing ID. */
      toast({
        title: "Enterprise is billed to an organization",
        description:
          "This plan needs an organization account, and you're signed in as an individual. Sign in as the org owner, or pick Pro for individual use.",
      });
      return;
    }

    setCreating("Enterprise");

    try {
      const res = await fetch(CREATE_ORG_ORDER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orgId,
          billingCycle: toBillingCycle(annual),
          planKey: "enterprise",
        }),
        credentials: "include",
      });

      const data = await res.json();

      if (!res.ok || !data?.success) {
        toast({
          title: "Couldn't start enterprise checkout",
          description: String(data?.error || `Server responded ${res.status}.`),
        });
        return;
      }

      await ensureRazorpay();

      const checkoutRes = await openCheckout({
        key: data.key,
        order: data.order,
      });

      const vRes = await fetch(VERIFY_ORG_PAYMENT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paymentId: checkoutRes.razorpay_payment_id,
          orderId: checkoutRes.razorpay_order_id,
          signature: checkoutRes.razorpay_signature,
        }),
        credentials: "include",
      });

      const vJson = await vRes.json();

      if (!vRes.ok || !vJson?.success) {
        /* The money may well have been taken — Razorpay collected it and our
           verify call is what failed. Never say "payment failed" here. */
        toast({
          title: "Payment couldn't be confirmed",
          description:
            "If you were charged, the plan activates once we reconcile it. Contact support with your payment ID if it doesn't.",
        });
        return;
      }

      console.log("[Subscribe/ORG] ✅ verify success:", vJson);

      pushGtmPurchase({
        transactionId: String(data.order?.id || checkoutRes.razorpay_order_id),
        value: Number(data.order?.amount || 0) / 100,
        itemName: "Enterprise plan",
        itemCategory: "subscription",
        planName: ENTERPRISE_PLAN_KEY,
      });

      finishPurchase(vJson);
    } catch (e: any) {
      console.error("[Subscribe/ORG] ❌ FLOW FAILED:", e?.message || e);
      toast(
        e?.message === "checkout_dismissed"
          ? { title: "Checkout closed", description: "Payment was not completed." }
          : {
              title: "Enterprise purchase failed",
              description: e?.message || "Something went wrong. Please try again.",
            },
      );
    } finally {
      setCreating(null);
    }
  };

  const choose = (plan: PlanKey) => {
    setSelected(plan);
    if (creating) return;
    if (plan === "Enterprise") startEnterprisePurchase();
    else startPurchase(plan);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#07080A] text-white">
      {/* Two soft brand glows behind the hero — the same pink and blue as the
          gradient, kept faint so the cards stay the brightest thing on screen. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[620px] overflow-hidden">
        <div className="absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-[70%] rounded-full bg-[#FF14EF]/[0.10] blur-[120px]" />
        <div className="absolute left-1/2 top-[-160px] h-[480px] w-[820px] -translate-x-[20%] rounded-full bg-[#1A73E8]/[0.12] blur-[120px]" />
      </div>

      <Header />

      <main className='relative mx-auto max-w-[1160px] px-4 pb-20 pt-4 font-["Inter"] sm:px-6 lg:pt-6'>
        {/* Hero */}
        <section className="mx-auto max-w-[720px] text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[12px] font-medium text-white/70">
            <Sparkles className="h-3.5 w-3.5 text-[#E879F9]" aria-hidden />
            Pricing
          </span>
          <h1 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] sm:text-[42px]">
            Plans that grow with{" "}
            <span
              className="whitespace-nowrap bg-clip-text text-transparent"
              style={{ backgroundImage: "linear-gradient(90deg, #FF14EF 0%, #1A73E8 100%)" }}
            >
              your prompts
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-[540px] text-[14.5px] leading-relaxed text-white/60">
            Start free with SmartGen and the Prompt Optimizer. Upgrade for more monthly tokens,
            unlimited history and faster support.
          </p>

          <BillingToggle annual={annual} onChange={setAnnual} />
        </section>

        {/* Plans */}
        <section
          aria-label="Plans"
          className="mx-auto mt-8 grid max-w-[420px] grid-cols-1 gap-5 md:max-w-none md:grid-cols-3 md:gap-4 lg:gap-6"
        >
          {PLAN_ORDER.map((plan) => {
            const cta = ctaFor(plan);
            return (
              <PlanCard
                key={plan}
                plan={plan}
                annual={annual}
                pricing={pricing(plan)}
                isCurrent={cta.isCurrent}
                ctaLabel={cta.ctaLabel}
                disabled={cta.disabled || (creating !== null && creating !== plan)}
                loading={creating === plan}
                selected={selected === plan}
                onSelect={() => setSelected(plan)}
                onChoose={() => choose(plan)}
              />
            );
          })}
        </section>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[12.5px] text-white/45">
          <ShieldCheck className="h-4 w-4 shrink-0 text-white/40" aria-hidden />
          Payments are processed securely by Razorpay. Prices in INR.
        </p>

        <ComparisonTable annual={annual} pricing={pricing} />
      </main>

      <Footer />
    </div>
  );
}

/* -------------------- Plan content -------------------- */

const PLAN_ORDER: PlanKey[] = ["Free", "Pro", "Enterprise"];

/* Monthly prices and token allowances mirror server/config/plans.js, which is
   what checkout actually charges and grants. Change them there first. */
const PLAN_META: Record<
  PlanKey,
  { column: PlanColumn; audience: string; blurb: string; priceMonthly: number; tokens: string; popular?: boolean }
> = {
  Free: {
    column: "free",
    audience: "For individuals",
    blurb: "Everything you need to try Tokun's AI tools.",
    priceMonthly: 0,
    tokens: "5,000",
  },
  Pro: {
    column: "pro",
    audience: "For individuals",
    blurb: "For people who optimise prompts every day.",
    priceMonthly: 799,
    tokens: "1,00,000",
    popular: true,
  },
  Enterprise: {
    column: "ent",
    audience: "For organizations",
    blurb: "One shared token pool for your whole team.",
    priceMonthly: 7999,
    tokens: "10,00,000",
  },
};

type Pricing = { monthly: number; perMonth: number; yearlyTotal: number };

/* -------------------- Billing toggle -------------------- */

function BillingToggle({ annual, onChange }: { annual: boolean; onChange: (v: boolean) => void }) {
  const option = (value: boolean, label: React.ReactNode) => {
    const active = annual === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => onChange(value)}
        className={`relative flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
          active ? "text-white" : "text-white/55 hover:text-white/80"
        }`}
        style={active ? { background: GRAD } : undefined}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      role="radiogroup"
      aria-label="Billing cycle"
      className="mx-auto mt-5 inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-1"
    >
      {option(false, "Monthly")}
      {option(
        true,
        <>
          Yearly
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${
              annual ? "bg-white/20 text-white" : "bg-emerald-400/15 text-emerald-300"
            }`}
          >
            Save 20%
          </span>
        </>
      )}
    </div>
  );
}

/* -------------------- Plan card -------------------- */

function PlanCard({
  plan,
  annual,
  pricing,
  isCurrent,
  ctaLabel,
  disabled,
  loading,
  selected,
  onSelect,
  onChoose,
}: {
  plan: PlanKey;
  annual: boolean;
  pricing: Pricing;
  isCurrent: boolean;
  ctaLabel: string;
  disabled: boolean;
  loading: boolean;
  selected: boolean;
  onSelect: () => void;
  onChoose: () => void;
}) {
  const meta = PLAN_META[plan];
  const isFree = pricing.monthly === 0;
  // The gradient follows the selected card; "Most popular" stays on Pro.
  const featured = selected;
  // Secondary text needs more weight on the gradient than on the dark card.
  const muted = featured ? "text-white/75" : "text-white/45";

  const body = (
    <div
      className="relative flex h-full flex-col rounded-[19px] p-6 transition-[background] duration-300 sm:p-7"
      style={{ background: featured ? SELECTED_CARD_BG : "#0B0B0E" }}
    >
      {/* Name + badge */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{plan}</h2>
        {isCurrent ? (
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            Your plan
          </span>
        ) : meta.popular ? (
          <span
            className="rounded-full border border-white/30 px-2.5 py-1 text-[11px] font-semibold text-white"
            style={{ background: GRAD }}
          >
            Most popular
          </span>
        ) : null}
      </div>
      <p className={`mt-1 text-[12.5px] ${muted}`}>{meta.audience}</p>
      <p className="mt-4 min-h-[40px] text-[13.5px] leading-relaxed text-white/65">{meta.blurb}</p>

      {/* Price */}
      <div className="mt-6">
        <div className="flex items-end gap-2">
          <span className="text-[40px] font-semibold leading-none tracking-[-0.03em]">
            {INR(pricing.perMonth)}
          </span>
          <span className="pb-1 text-[13px] text-white/50">/ month</span>
          {annual && !isFree && (
            <span className="pb-1 text-[13px] text-white/35 line-through">{INR(pricing.monthly)}</span>
          )}
        </div>
        <p className={`mt-2 h-[18px] text-[12.5px] ${muted}`}>
          {isFree
            ? "No payment needed"
            : annual
              ? `${INR(pricing.yearlyTotal)} billed yearly`
              : "Billed monthly"}
        </p>
      </div>

      {/* CTA — right under the price so the three buttons line up across cards */}
      <button
        type="button"
        onClick={() => !disabled && !loading && onChoose()}
        disabled={disabled || loading}
        aria-busy={loading}
        className={`mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[14px] font-semibold leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0E] ${
          isCurrent
            ? "cursor-default border border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
            : disabled
              ? "cursor-default border border-white/10 bg-white/[0.03] text-white/40"
              : featured
                ? "border border-white text-white shadow-[0_8px_30px_-8px_rgba(255,20,239,0.55)] hover:brightness-110"
                : "border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
        }`}
        style={!isCurrent && !disabled && featured ? { background: GRAD } : undefined}
      >
        {loading && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
        )}
        {loading ? "Opening checkout…" : ctaLabel}
      </button>

      {/* What's included */}
      <div className="mt-7 border-t border-white/[0.08] pt-6">
        <p className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${muted}`}>What's included</p>
        <ul className="mt-4 space-y-3">
          <FeatureItem included>
            <span className="font-semibold text-white">{meta.tokens}</span> tokens every month
          </FeatureItem>
          {COMPARISON_ROWS.map((r) => {
            const v = r[meta.column];
            const included = v !== false;
            return (
              /* Exclusions only on phones, where this list is the whole
                 comparison; from md up the table below shows them. */
              <FeatureItem key={r.label} included={included} className={included ? "" : "md:hidden"}>
                {r.label}
                {typeof v === "string" && <span className={muted}> · {v}</span>}
              </FeatureItem>
            );
          })}
        </ul>
      </div>
    </div>
  );

  /* A 1px frame on every card: the gradient on the selected one, a faint line
     on the rest. Same thickness either way, so selecting never shifts layout. */
  return (
    <div
      onClick={onSelect}
      className={`relative cursor-pointer rounded-[20px] p-px transition-shadow duration-300 ${
        selected ? "shadow-[0_0_60px_-20px_rgba(255,20,239,0.5)]" : "hover:shadow-[0_0_40px_-24px_rgba(255,255,255,0.35)]"
      }`}
      style={{ background: selected ? GRAD : "rgba(255,255,255,0.09)" }}
    >
      {body}
    </div>
  );
}

function FeatureItem({
  included,
  className = "",
  children,
}: {
  included: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <li className={`flex items-start gap-2.5 ${className}`}>
      {included ? (
        <span className="mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#A855F7]/15">
          <Check className="h-3 w-3 text-[#D8B4FE]" strokeWidth={3} aria-hidden />
        </span>
      ) : (
        <span className="mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white/[0.04]">
          <Minus className="h-3 w-3 text-white/25" strokeWidth={3} aria-hidden />
        </span>
      )}
      <span className={`text-[13.5px] leading-snug ${included ? "text-white/80" : "text-white/35"}`}>
        <span className="sr-only">{included ? "Included: " : "Not included: "}</span>
        {children}
      </span>
    </li>
  );
}

/* -------------------- Plan comparison -------------------- */

/**
 * What the three plans differ on, as data — drawn twice: as the table on a wide
 * screen, and inside each card on a phone, where a 4-column table does not fit.
 * A cell is `true`/`false` (included or not) or a string (included, with detail).
 */
/* `PlanColumn`, not `PlanKey` — that name is already the display name
   ("Free" | "Pro" | "Enterprise"). This one names a column of the data below. */
type PlanColumn = "free" | "pro" | "ent";
type Cell = boolean | string;

const COMPARISON_ROWS: { label: string; free: Cell; pro: Cell; ent: Cell }[] = [
  { label: "SmartGen and Prompt Optimizer", free: true, pro: true, ent: true },
  { label: "Prompt history", free: "up to 5 entries", pro: "unlimited", ent: "unlimited" },
  /* Per server/config/plans.js usageModes: Free tracks a monthly total only;
     Pro and Enterprise also break usage down by section. */
  { label: "Section-wise token usage", free: false, pro: true, ent: true },
  // Bundle sizes and prices from server/config/plans.js features.extraTokens.
  { label: "Extra tokens", free: false, pro: "50,000 for ₹400", ent: "1,00,000 for ₹799" },
  { label: "Email support", free: true, pro: true, ent: true },
  { label: "Chat support", free: false, pro: true, ent: true },
  { label: "Phone support", free: "9:00–18:00, Mon–Sun", pro: "9:00–18:00, Mon–Sun", ent: "24/7 dedicated" },
  { label: "Team features", free: false, pro: false, ent: true },
  { label: "Team members", free: false, pro: false, ent: true },
];

function ComparisonTable({
  annual,
  pricing,
}: {
  annual: boolean;
  pricing: (p: PlanKey) => Pricing;
}) {
  const cell = (v: Cell) =>
    typeof v === "boolean" ? (
      v ? (
        <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#A855F7]/15">
          <Check className="h-3.5 w-3.5 text-[#D8B4FE]" strokeWidth={3} aria-label="Included" />
        </span>
      ) : (
        <Minus className="inline-block h-4 w-4 text-white/20" aria-label="Not included" />
      )
    ) : (
      <span className="text-[13px] text-white/75">{v}</span>
    );

  return (
    /* md and up only — on a phone the same rows are inside each card. */
    <section className="mt-24 hidden md:block" aria-labelledby="compare-heading">
      <div className="text-center">
        <h2 id="compare-heading" className="text-[28px] font-semibold tracking-[-0.02em]">
          Compare plans
        </h2>
        <p className="mt-2 text-[14px] text-white/50">Every feature, side by side.</p>
      </div>

      <div className="mt-10 overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0B0B0E]">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            <col className="w-[34%]" />
            <col />
            <col className="bg-[#FF14EF]/[0.035]" />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-white/[0.08]">
              <th scope="col" className="px-6 py-5 text-[12px] font-medium uppercase tracking-[0.08em] text-white/40">
                Features
              </th>
              {PLAN_ORDER.map((p) => (
                <th key={p} scope="col" className="px-4 py-5 text-center">
                  <div className="text-[15px] font-semibold text-white">{p}</div>
                  <div className="mt-1 text-[12.5px] font-normal text-white/45">
                    {INR(pricing(p).perMonth)} / month{annual && pricing(p).monthly > 0 ? ", billed yearly" : ""}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-white/[0.06]">
              <th scope="row" className="px-6 py-4 text-[13.5px] font-normal text-white/80">
                Monthly tokens
              </th>
              {PLAN_ORDER.map((p) => (
                <td key={p} className="px-4 py-4 text-center text-[13.5px] font-semibold text-white">
                  {PLAN_META[p].tokens}
                </td>
              ))}
            </tr>
            {COMPARISON_ROWS.map((r, i) => (
              <tr key={r.label} className={i < COMPARISON_ROWS.length - 1 ? "border-b border-white/[0.06]" : ""}>
                <th scope="row" className="px-6 py-4 text-[13.5px] font-normal text-white/80">
                  {r.label}
                </th>
                <td className="px-4 py-4 text-center">{cell(r.free)}</td>
                <td className="px-4 py-4 text-center">{cell(r.pro)}</td>
                <td className="px-4 py-4 text-center">{cell(r.ent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
