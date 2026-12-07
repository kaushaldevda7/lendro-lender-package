import { describe, expect, it } from "vitest";
import { askPaid, clearHeld, held, hold, paidIdFrom, type Store } from "./held";

function memory(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
const DAY = 86_400_000;
const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("holding the check while the user pays", () => {
  it("gives back what was held", () => {
    const store = memory();
    expect(hold(store, "the saved check", 1_000)).toBe(true);
    expect(held(store, 2_000)).toBe("the saved check");
  });

  it("clears it after 30 days, and on demand", () => {
    const store = memory();
    hold(store, "x", 0);
    expect(held(store, 30 * DAY)).toBe("x");
    expect(held(store, 30 * DAY + 1)).toBeNull();
    expect(store.data.size).toBe(0);
    hold(store, "y", 0);
    clearHeld(store);
    expect(held(store, 1)).toBeNull();
  });

  it("damaged storage is cleared, not trusted", () => {
    const store = memory();
    store.setItem("lendro-held-check", "{not json");
    expect(held(store, 1)).toBeNull();
    expect(store.data.size).toBe(0);
  });

  it("works without storage: nothing is held and nothing breaks", () => {
    expect(hold(null, "x", 0)).toBe(false);
    expect(held(null, 0)).toBeNull();
    clearHeld(null);
  });
});

describe("coming back from the payment page", () => {
  it("takes only a Stripe session id from the address", () => {
    expect(paidIdFrom("?paid=cs_test_a1B2c3D4e5F6g7H8")).toBe("cs_test_a1B2c3D4e5F6g7H8");
    expect(paidIdFrom("?paid=%3Cscript%3E")).toBeNull();
    expect(paidIdFrom("?other=1")).toBeNull();
    expect(paidIdFrom("")).toBeNull();
  });

  it("reads the service's answer", async () => {
    expect(await askPaid("cs_test_a1B2c3D4e5F6g7H8", reply(200, { paid: true }))).toBe("paid");
    expect(await askPaid("cs_test_a1B2c3D4e5F6g7H8", reply(200, { paid: false }))).toBe("not paid");
    expect(await askPaid("cs_test_a1B2c3D4e5F6g7H8", reply(503, { paid: false, reason: "not set up" }))).toBe("not set up");
    expect(await askPaid("cs_test_a1B2c3D4e5F6g7H8", reply(502, { paid: false, reason: "try again" }))).toBe("try again");
    expect(await askPaid("cs_test_a1B2c3D4e5F6g7H8", (async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toBe("try again");
  });

  it("sends only the session id", async () => {
    let asked = "";
    await askPaid("cs_test_a1B2c3D4e5F6g7H8", (async (url: string) => { asked = url; return new Response("{}"); }) as unknown as typeof fetch);
    expect(asked).toBe("/paid?id=cs_test_a1B2c3D4e5F6g7H8");
  });
});
