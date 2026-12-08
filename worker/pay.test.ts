import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript module used by the Worker
import { checkPaid, isPaid, isRefunded, paymentIdOf, refund, sessionIdOk } from "./pay.js";

const NOW = 1_800_000_000;
const LINK = "plink_1ABC";
const good = { object: "checkout.session", status: "complete", payment_status: "paid", payment_link: LINK, created: NOW - 3600 };
const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });
const env = { STRIPE_KEY: "rk_test_made_up_for_this_test", PAYMENT_LINK_ID: LINK };
const ID = "cs_test_a1B2c3D4e5F6g7H8";

describe("deciding whether the package is unlocked", () => {
  it("accepts a paid, complete session from Lendro's own payment link", () => {
    expect(isPaid(good, LINK, NOW)).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isPaid({ ...good, payment_status: "unpaid" }, LINK, NOW)).toBe(false);
    expect(isPaid({ ...good, status: "open" }, LINK, NOW)).toBe(false);
    expect(isPaid({ ...good, payment_link: "plink_someone_else" }, LINK, NOW)).toBe(false);
    expect(isPaid({ ...good, payment_link: null }, LINK, NOW)).toBe(false);
    expect(isPaid({ ...good, object: "payment_intent" }, LINK, NOW)).toBe(false);
    expect(isPaid(good, "", NOW)).toBe(false);
    expect(isPaid(null, LINK, NOW)).toBe(false);
  });

  it("unlocks for 30 days and no longer", () => {
    expect(isPaid({ ...good, created: NOW - 30 * 86_400 }, LINK, NOW)).toBe(true);
    expect(isPaid({ ...good, created: NOW - 30 * 86_400 - 1 }, LINK, NOW)).toBe(false);
  });

  it("only text shaped like a Stripe session id is ever sent to Stripe", () => {
    expect(sessionIdOk(ID)).toBe(true);
    expect(sessionIdOk("cs_live_a1B2c3D4e5F6g7H8")).toBe(true);
    expect(sessionIdOk("cs_test_../../v1/customers")).toBe(false);
    expect(sessionIdOk("pi_12345678901234")).toBe(false);
    expect(sessionIdOk(undefined)).toBe(false);
  });
});

describe("asking Stripe", () => {
  it("says paid when Stripe says so", async () => {
    const now = Math.floor(Date.now() / 1000);
    expect(await checkPaid(ID, env, answer(200, { ...good, created: now - 60 }))).toEqual({ status: 200, body: { paid: true } });
  });

  it("sends the key to Stripe only, for that one session", async () => {
    let asked = "";
    let auth = "";
    await checkPaid(ID, env, async (url: string, init: { headers: Record<string, string> }) => {
      asked = url;
      auth = init.headers.Authorization ?? "";
      return new Response("{}", { status: 200 });
    });
    expect(asked).toBe(`https://api.stripe.com/v1/checkout/sessions/${ID}?expand[]=payment_intent.latest_charge`);
    expect(auth).toBe("Bearer rk_test_made_up_for_this_test");
  });

  it("says not paid for a session Stripe does not know, and never throws", async () => {
    expect(await checkPaid(ID, env, answer(404, {}))).toEqual({ status: 200, body: { paid: false } });
    expect((await checkPaid(ID, env, answer(500, {}))).status).toBe(502);
    expect((await checkPaid(ID, env, async () => { throw new Error("network"); })).status).toBe(502);
  });

  it("does nothing without its settings, with a bad id, or with a live id against a test key", async () => {
    const never = async () => { throw new Error("must not be called"); };
    expect((await checkPaid(ID, {}, never)).body).toEqual({ paid: false, reason: "not set up" });
    expect((await checkPaid("nonsense", env, never)).status).toBe(400);
    expect((await checkPaid("cs_live_a1B2c3D4e5F6g7H8", env, never)).status).toBe(400);
  });
});

/** Stripe's answers in order, with a note of what was asked each time. */
function stripe(...answers: Array<[number, unknown]>) {
  const calls: Array<{ url: string; method: string; headers: Record<string, string>; body: string }> = [];
  const fetcher = async (url: string, init: { method?: string; headers: Record<string, string>; body?: string }) => {
    calls.push({ url, method: init.method ?? "GET", headers: init.headers, body: init.body ?? "" });
    const [status, body] = answers[calls.length - 1] ?? [500, {}];
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, fetcher };
}
const fresh = () => ({ ...good, created: Math.floor(Date.now() / 1000) - 60 });
const withCharge = (charge: object) => ({ ...fresh(), payment_intent: { id: "pi_3ABCdef123", latest_charge: charge } });

describe("a refunded payment", () => {
  it("is seen from the charge, whole or in part", () => {
    expect(isRefunded(withCharge({ refunded: true, amount_refunded: 12900 }))).toBe(true);
    expect(isRefunded(withCharge({ refunded: false, amount_refunded: 500 }))).toBe(true);
    expect(isRefunded(withCharge({ refunded: false, amount_refunded: 0 }))).toBe(false);
    expect(isRefunded(fresh())).toBe(false);
  });

  it("no longer unlocks the package", async () => {
    const { fetcher } = stripe([200, withCharge({ refunded: true, amount_refunded: 12900 })]);
    expect(await checkPaid(ID, env, fetcher)).toEqual({ status: 200, body: { paid: false, reason: "refunded" } });
  });

  it("is still checked with a key that may only read sessions", async () => {
    const { calls, fetcher } = stripe([403, {}], [200, fresh()]);
    expect(await checkPaid(ID, env, fetcher)).toEqual({ status: 200, body: { paid: true } });
    expect(calls[1]!.url).toBe(`https://api.stripe.com/v1/checkout/sessions/${ID}`);
  });
});

describe("sending a refund", () => {
  it("refunds the whole payment once, against that session's own payment", async () => {
    const { calls, fetcher } = stripe([200, withCharge({ refunded: false, amount_refunded: 0 })], [200, { object: "refund", status: "succeeded" }]);
    expect(await refund(ID, env, fetcher)).toEqual({ status: 200, body: { refunded: true } });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ url: "https://api.stripe.com/v1/refunds", method: "POST", body: "payment_intent=pi_3ABCdef123&reason=requested_by_customer" });
    expect(calls[1]!.headers["Idempotency-Key"]).toBe(`lendro-refund-${ID}`);
    // No amount is sent, so Stripe refunds exactly what was paid and the browser cannot choose a figure.
    expect(calls[1]!.body).not.toContain("amount");
  });

  it("does not refund twice", async () => {
    const already = stripe([200, withCharge({ refunded: true, amount_refunded: 12900 })]);
    expect(await refund(ID, env, already.fetcher)).toEqual({ status: 200, body: { refunded: true } });
    expect(already.calls).toHaveLength(1);
    const race = stripe([200, withCharge({ refunded: false, amount_refunded: 0 })], [400, { error: { code: "charge_already_refunded" } }]);
    expect(await refund(ID, env, race.fetcher)).toEqual({ status: 200, body: { refunded: true } });
  });

  it("refuses a payment that is not Lendro's, not paid, or older than 30 days", async () => {
    const old = { ...withCharge({ refunded: false, amount_refunded: 0 }), created: Math.floor(Date.now() / 1000) - 31 * 24 * 60 * 60 };
    const other = { ...withCharge({ refunded: false, amount_refunded: 0 }), payment_link: "plink_someone_else" };
    const unpaid = { ...withCharge({ refunded: false, amount_refunded: 0 }), payment_status: "unpaid" };
    for (const session of [old, other, unpaid]) {
      const { calls, fetcher } = stripe([200, session]);
      expect(await refund(ID, env, fetcher)).toEqual({ status: 200, body: { refunded: false, reason: "not possible" } });
      expect(calls).toHaveLength(1);
    }
    const unknown = stripe([404, {}]);
    expect((await refund(ID, env, unknown.fetcher)).body).toEqual({ refunded: false, reason: "not possible" });
  });

  it("says so when the stored key may not make refunds, or Stripe fails", async () => {
    const noRight = stripe([200, withCharge({ refunded: false, amount_refunded: 0 })], [403, {}]);
    expect(await refund(ID, env, noRight.fetcher)).toEqual({ status: 503, body: { refunded: false, reason: "not set up" } });
    const failed = stripe([200, withCharge({ refunded: false, amount_refunded: 0 })], [200, { object: "refund", status: "failed" }]);
    expect((await refund(ID, env, failed.fetcher)).body).toEqual({ refunded: false, reason: "try again" });
    const down = stripe([200, withCharge({ refunded: false, amount_refunded: 0 })], [500, {}]);
    expect((await refund(ID, env, down.fetcher)).status).toBe(502);
  });

  it("does nothing without its settings or with a bad id, and only takes a real payment id", async () => {
    const never = async () => { throw new Error("must not be called"); };
    expect((await refund(ID, {}, never)).body).toEqual({ refunded: false, reason: "not set up" });
    expect((await refund("nonsense", env, never)).status).toBe(400);
    expect((await refund("cs_live_a1B2c3D4e5F6g7H8", env, never)).status).toBe(400);
    expect(paymentIdOf({ payment_intent: "pi_3ABCdef123" })).toBe("pi_3ABCdef123");
    expect(paymentIdOf({ payment_intent: "x&amount=1" })).toBeNull();
    expect(paymentIdOf({})).toBeNull();
  });
});
