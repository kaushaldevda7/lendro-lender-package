/**
 * Keeping the user's check in their own browser while they pay on Stripe's page, so it is still there when they
 * come back. It is held on their computer only, for at most 30 days, and cleared after the download or when they
 * press "Delete now". Nothing here is sent anywhere.
 */

const KEY = "lendro-held-check";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** The part of the browser's storage this module uses, so tests can pass their own. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser's own storage, or null where it is switched off (some private windows). */
export function browserStore(): Store | null {
  try {
    const store = window.localStorage;
    store.setItem(`${KEY}-test`, "1");
    store.removeItem(`${KEY}-test`);
    return store;
  } catch {
    return null;
  }
}

/** Holds the saved-check text. Returns false when the browser will not store it. */
export function hold(store: Store | null, savedText: string, now: number): boolean {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify({ at: now, check: savedText }));
    return true;
  } catch {
    return false;
  }
}

/** The held saved-check text, or null when there is none or it is older than 30 days (then it is cleared). */
export function held(store: Store | null, now: number): string | null {
  if (!store) return null;
  try {
    const raw = store.getItem(KEY);
    if (raw === null) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) throw new Error("damaged");
    const { at, check } = data as { at?: unknown; check?: unknown };
    if (typeof at !== "number" || typeof check !== "string" || now - at > MAX_AGE_MS || now < at - 60_000) throw new Error("old");
    return check;
  } catch {
    clearHeld(store);
    return null;
  }
}

export function clearHeld(store: Store | null): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** The Stripe checkout session id the browser came back with, taken from the page address. Null when there is none. */
export function paidIdFrom(search: string): string | null {
  const id = new URLSearchParams(search).get("paid");
  return id !== null && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id) ? id : null;
}

export type Unlock = "checking" | "paid" | "not paid" | "refunded" | "not set up" | "try again";

/** Asks Lendro's service whether the session was paid. Only the session id is sent. */
export async function askPaid(id: string, fetcher: typeof fetch = fetch): Promise<Unlock> {
  try {
    const response = await fetcher(`/paid?id=${encodeURIComponent(id)}`, { cache: "no-store" });
    const body: unknown = await response.json().catch(() => null);
    const data = typeof body === "object" && body !== null ? (body as { paid?: unknown; reason?: unknown }) : {};
    if (data.paid === true) return "paid";
    if (data.reason === "refunded") return "refunded";
    if (data.reason === "not set up") return "not set up";
    if (response.status >= 500) return "try again";
    return "not paid";
  } catch {
    return "try again";
  }
}

export type RefundAnswer = "refunded" | "not possible" | "not set up" | "try again";

/** Asks Lendro's service to send the payment back to the card. Only the session id is sent. */
export async function askRefund(id: string, fetcher: typeof fetch = fetch): Promise<RefundAnswer> {
  try {
    const response = await fetcher(`/refund?id=${encodeURIComponent(id)}`, { method: "POST", cache: "no-store" });
    const body: unknown = await response.json().catch(() => null);
    const data = typeof body === "object" && body !== null ? (body as { refunded?: unknown; reason?: unknown }) : {};
    if (data.refunded === true) return "refunded";
    if (data.reason === "not set up") return "not set up";
    if (data.reason === "not possible" || data.reason === "bad id") return "not possible";
    return "try again";
  } catch {
    return "try again";
  }
}
