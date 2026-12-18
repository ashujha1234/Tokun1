// lib/gtm.ts
//
// Events for Google Tag Manager (GTM-5JRSWRCF, loaded by public/gtm-boot.js).
//
// This is a single-page app: signup, login and the rest finish with a fetch and
// a client-side navigate(), never a real form submit or a page load. GTM's
// built-in "Form Submission" and "Page View" triggers therefore never see them.
// The app has to say what happened, as a dataLayer event, and GTM fires on that
// with a "Custom Event" trigger whose event name matches exactly.
//
// Tags on these triggers must be built-in templates (e.g. "Google Analytics:
// GA4 Event"). "Custom HTML" tags inject inline script, which the site's CSP
// blocks — they show up in Tag Assistant as failed.

type DataLayerEvent = { event: string } & Record<string, unknown>;

export function pushGtmEvent(event: string, params: Record<string, unknown> = {}) {
  try {
    const w = window as unknown as { dataLayer?: DataLayerEvent[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event, ...params });
  } catch {
    // Analytics must never break the flow it is reporting on.
  }
}

/* A completed payment, in GA4's recommended "purchase" shape.

   Pushed only AFTER the server has verified the payment — never on checkout
   open, and never when verify fails — so a GA4 purchase means money that
   actually arrived.

   `value` is in rupees (Razorpay orders carry paise; divide by 100 before
   passing). The same figures go out twice: flat, for simple GTM variables, and
   under `ecommerce`, which is what a GA4 Event tag reads when "Send Ecommerce
   data" is on. The `ecommerce: null` push first is Google's advice, so one
   purchase's items never leak into the next event. */
export function pushGtmPurchase(p: {
  transactionId: string;
  value: number;
  itemName: string;
  itemCategory: "subscription" | "extra_tokens" | "prompt" | "cart" | "hire" | "service";
  planName?: string;
  quantity?: number;
}) {
  const value = Math.round((Number(p.value) || 0) * 100) / 100;
  try {
    // No `event` key, as Google's snippet has it: this only resets the
    // ecommerce object and must not match any trigger.
    const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ ecommerce: null });
  } catch {
    // see pushGtmEvent
  }
  pushGtmEvent("purchase", {
    transaction_id: p.transactionId,
    value,
    currency: "INR",
    item_category: p.itemCategory,
    ...(p.planName ? { plan_name: p.planName } : {}),
    ecommerce: {
      transaction_id: p.transactionId,
      value,
      currency: "INR",
      items: [
        {
          // e.g. "subscription_pro", "prompt" — a stable id GA4 can group by.
          item_id: p.planName ? `${p.itemCategory}_${p.planName}` : p.itemCategory,
          item_name: p.itemName,
          item_category: p.itemCategory,
          price: value,
          quantity: p.quantity || 1,
        },
      ],
    },
  });
}
