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
