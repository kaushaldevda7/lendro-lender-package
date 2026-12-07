/**
 * Payment helpers for Lendro's small service. Payment itself happens on Stripe's own page.
 * Afterwards the browser comes back with the id of its Stripe checkout session, and the service asks Stripe
 * whether that session was paid. No document and no number from a return is involved.
 */

/** How long a paid session unlocks the package: 30 days, as the plan says. */
export const UNLOCK_DAYS = 30;

/** True when the text has the shape of a Stripe checkout session id. Anything else is never sent to Stripe. */
export function sessionIdOk(id) {
  return typeof id === "string" && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id);
}

/**
 * Decides from Stripe's answer whether the package is unlocked.
 * The session must be Lendro's own payment link, complete, paid, and no older than 30 days.
 */
export function isPaid(session, paymentLinkId, nowSeconds) {
  if (typeof session !== "object" || session === null) return false;
  if (session.object !== "checkout.session") return false;
  if (session.status !== "complete" || session.payment_status !== "paid") return false;
  if (typeof paymentLinkId !== "string" || paymentLinkId === "" || session.payment_link !== paymentLinkId) return false;
  if (typeof session.created !== "number") return false;
  const age = nowSeconds - session.created;
  return age >= -300 && age <= UNLOCK_DAYS * 24 * 60 * 60;
}

/** Asks Stripe about one session. Returns { paid } or { error } and never throws. */
export async function checkPaid(id, env, fetcher = fetch) {
  if (!sessionIdOk(id)) return { status: 400, body: { paid: false, reason: "bad id" } };
  if (!env.STRIPE_KEY || !env.PAYMENT_LINK_ID) return { status: 503, body: { paid: false, reason: "not set up" } };
  // A test-mode id is only ever checked with a test-mode key, and a live id with a live key.
  const keyIsLive = !/_test_/.test(env.STRIPE_KEY);
  if (keyIsLive !== id.startsWith("cs_live_")) return { status: 400, body: { paid: false, reason: "bad id" } };
  let response;
  try {
    response = await fetcher(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
      headers: { Authorization: `Bearer ${env.STRIPE_KEY}` },
    });
  } catch {
    return { status: 502, body: { paid: false, reason: "try again" } };
  }
  if (response.status === 404) return { status: 200, body: { paid: false } };
  if (!response.ok) return { status: 502, body: { paid: false, reason: "try again" } };
  let session = null;
  try {
    session = await response.json();
  } catch {
    return { status: 502, body: { paid: false, reason: "try again" } };
  }
  return { status: 200, body: { paid: isPaid(session, env.PAYMENT_LINK_ID, Math.floor(Date.now() / 1000)) } };
}
