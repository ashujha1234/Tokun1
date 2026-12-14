/* Google Tag Manager setup (container GTM-5JRSWRCF).
 *
 * The inline part of the GTM snippet, moved to a file because the CSP has no
 * `script-src 'unsafe-inline'` and would block it inside index.html. The
 * container script itself is loaded by the <script async src=".../gtm.js">
 * tag right after this one in index.html. The googletagmanager.com /
 * google-analytics.com origins it needs are allowed in
 * public/staticwebapp.config.json.
 *
 * Loaded before gtm.js so dataLayer and gtag exist before the container runs.
 *
 * Note: GTM "Custom HTML" tags inject inline script and will NOT run under this
 * CSP. Use the built-in tag templates (GA4 etc.) instead.
 */
window.dataLayer = window.dataLayer || [];
function gtag() {
  dataLayer.push(arguments);
}
gtag('js', new Date());

/* The start event from Google's standard GTM snippet. GTM's "Page View" and
   "Initialization" triggers fire on this event, so without it the container
   loads but those tags never run. */
dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
