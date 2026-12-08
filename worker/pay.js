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

/** True when Stripe's answer shows that money from this session's payment was sent back, in whole or in part. */
export function isRefunded(session) {
  const intent = typeof session === "object" && session !== null ? session.payment_intent : null;
  const charge = typeof intent === "object" && intent !== null ? intent.latest_charge : null;
  if (typeof charge !== "object" || charge === null) return false;
  return charge.refunded === true || (typeof charge.amount_refunded === "number" && charge.amount_refunded > 0);
}

/** The id of the payment behind a session, which is what a refund is made against. Null when Stripe gave none. */
export function paymentIdOf(session) {
  const intent = typeof session === "object" && session !== null ? session.payment_intent : null;
  const id = typeof intent === "string" ? intent : typeof intent === "object" && intent !== null ? intent.id : null;
  return typeof id === "string" && /^pi_[A-Za-z0-9_]{5,200}$/.test(id) ? id : null;
}

/** The checks made before anything is sent to Stripe. Returns an answer to give back, or null to go on. */
function refusal(id, env) {
  if (!sessionIdOk(id)) return { status: 400, reason: "bad id" };
  if (!env.STRIPE_KEY || !env.PAYMENT_LINK_ID) return { status: 503, reason: "not set up" };
  // A test-mode id is only ever checked with a test-mode key, and a live id with a live key.
  const keyIsLive = !/_test_/.test(env.STRIPE_KEY);
  if (keyIsLive !== id.startsWith("cs_live_")) return { status: 400, reason: "bad id" };
  return null;
}

/**
 * Fetches one session from Stripe, with its payment and charge so a refund can be seen.
 * A key that may only read sessions is refused the fuller answer; then the session alone is fetched.
 * Returns { session } or { status, reason } and never throws.
 */
async function sessionFromStripe(id, env, fetcher) {
  const headers = { Authorization: `Bearer ${env.STRIPE_KEY}` };
  const address = `https://api.stripe.com/v1/checkout/sessions/${id}`;
  let response;
  try {
    response = await fetcher(`${address}?expand[]=payment_intent.latest_charge`, { headers });
    if (response.status === 401 || response.status === 403) response = await fetcher(address, { headers });
  } catch {
    return { status: 502, reason: "try again" };
  }
  if (response.status === 404) return { session: null };
  if (!response.ok) return { status: 502, reason: "try again" };
  try {
    return { session: await response.json() };
  } catch {
    return { status: 502, reason: "try again" };
  }
}

/** Asks Stripe about one session. Returns { paid } or { error } and never throws. A refunded payment is not paid. */
export async function checkPaid(id, env, fetcher = fetch) {
  const no = refusal(id, env);
  if (no) return { status: no.status, body: { paid: false, reason: no.reason } };
  const got = await sessionFromStripe(id, env, fetcher);
  if (got.status) return { status: got.status, body: { paid: false, reason: got.reason } };
  if (!isPaid(got.session, env.PAYMENT_LINK_ID, Math.floor(Date.now() / 1000))) return { status: 200, body: { paid: false } };
  if (isRefunded(got.session)) return { status: 200, body: { paid: false, reason: "refunded" } };
  return { status: 200, body: { paid: true } };
}

/**
 * Sends the money for one session back to the card it came from: the whole amount, once.
 * Allowed for Lendro's own paid sessions, for 30 days. Only the session id comes from the browser.
 * Returns { refunded } or { reason } and never throws.
 */
export async function refund(id, env, fetcher = fetch) {
  const no = refusal(id, env);
  if (no) return { status: no.status, body: { refunded: false, reason: no.reason } };
  const got = await sessionFromStripe(id, env, fetcher);
  if (got.status) return { status: got.status, body: { refunded: false, reason: got.reason } };
  if (!isPaid(got.session, env.PAYMENT_LINK_ID, Math.floor(Date.now() / 1000))) return { status: 200, body: { refunded: false, reason: "not possible" } };
  if (isRefunded(got.session)) return { status: 200, body: { refunded: true } };
  const payment = paymentIdOf(got.session);
  if (payment === null) return { status: 200, body: { refunded: false, reason: "not possible" } };

  let response;
  try {
    response = await fetcher("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
        // Stripe makes one refund for one key, however many times the button is pressed.
        "Idempotency-Key": `lendro-refund-${id}`,
      },
      body: new URLSearchParams({ payment_intent: payment, reason: "requested_by_customer" }).toString(),
    });
  } catch {
    return { status: 502, body: { refunded: false, reason: "try again" } };
  }
  // The key stored for Lendro may not be allowed to make refunds yet.
  if (response.status === 401 || response.status === 403) return { status: 503, body: { refunded: false, reason: "not set up" } };
  let made = null;
  try {
    made = await response.json();
  } catch {
    made = null;
  }
  // Stripe says so when the whole amount was already sent back.
  if (!response.ok && made?.error?.code === "charge_already_refunded") return { status: 200, body: { refunded: true } };
  if (!response.ok) return { status: 502, body: { refunded: false, reason: "try again" } };
  if (made?.object !== "refund" || made.status === "failed" || made.status === "canceled") return { status: 502, body: { refunded: false, reason: "try again" } };
  return { status: 200, body: { refunded: true } };
}
