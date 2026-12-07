import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript module used by the Worker
import { checkPaid, isPaid, sessionIdOk } from "./pay.js";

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
    expect(asked).toBe(`https://api.stripe.com/v1/checkout/sessions/${ID}`);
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
