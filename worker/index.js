/**
 * Lendro's small service. It serves the built pages and counts anonymous step signals.
 * It never receives a document or a number from one: see signal.js.
 *
 * Bindings: COUNTS (D1 database) and ASSETS (the built files in dist).
 * Settings: PAYMENT_LINK_URL and PAYMENT_LINK_ID (public, in wrangler.jsonc) and STRIPE_KEY (a secret KD sets in
 * Cloudflare: a restricted Stripe key that can only read checkout sessions).
 */

import { checkPaid, refund } from "./pay.js";
import { signalKey } from "./signal.js";

/**
 * The page may load scripts, styles, images and its background worker only from Lendro's own address, and may
 * talk only to Lendro's own address. No outside script, font or tracker can run next to a tax return.
 */
export const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

function respond(body, status, headers) {
  // An answer with nothing in it is sent with no body at all: the standard does not allow a body, even an empty one, with 204.
  return new Response(body === "" ? null : body, { status, headers: { ...SECURITY_HEADERS, ...headers } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/c") {
      if (request.method !== "POST") return respond("", 405, {});
      // Read at most 200 characters, so nothing large can be sent here.
      const text = (await request.text()).slice(0, 200);
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
      const key = signalKey(body);
      if (key === null) return respond("", 400, {});
      const day = new Date().toISOString().slice(0, 10);
      await env.COUNTS.prepare(
        "INSERT INTO counts (day, event, n) VALUES (?1, ?2, 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1",
      )
        .bind(day, key)
        .run();
      return respond("", 204, {});
    }

    // "Get the full package": on to Stripe's own payment page.
    if (url.pathname === "/pay") {
      if (!env.PAYMENT_LINK_URL) return respond("Payment is not set up yet.", 503, { "Content-Type": "text/plain; charset=utf-8" });
      return respond("", 302, { Location: env.PAYMENT_LINK_URL, "Cache-Control": "no-store" });
    }

    // Back from Stripe: was this checkout session paid?
    if (url.pathname === "/paid") {
      const answer = await checkPaid(url.searchParams.get("id"), env);
      return respond(JSON.stringify(answer.body), answer.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    }

    // "Get a refund": the money for one paid session goes back to the card. Only from Lendro's own page.
    if (url.pathname === "/refund") {
      if (request.method !== "POST") return respond("", 405, {});
      if (request.headers.get("Origin") !== url.origin) return respond("", 403, {});
      const answer = await refund(url.searchParams.get("id"), env);
      if (answer.body.refunded === true) {
        const day = new Date().toISOString().slice(0, 10);
        await env.COUNTS.prepare("INSERT INTO counts (day, event, n) VALUES (?1, 'refund', 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1")
          .bind(day)
          .run()
          .catch(() => undefined);
      }
      return respond(JSON.stringify(answer.body), answer.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return respond("Not found", 404, { "Content-Type": "text/plain; charset=utf-8" });
    }

    // Everything else is a built file. It is sent with the same security headers.
    const asset = await env.ASSETS.fetch(request);
    const headers = new Headers(asset.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
  },
};
