/**
 * The only thing the site ever sends: an anonymous step signal for the counter.
 * It carries an event name and, for a file, the form name and tax year. Nothing else. See worker/signal.js.
 */

export type Signal =
  | { e: "visit" | "upload" | "review" | "loan" | "results" | "price" }
  | { e: "file_read" | "file_unreadable"; form: "1040" | "1120" | "1120-S" | "1065" | "K-1" | "other"; year: number };

export function send(signal: Signal): void {
  try {
    void fetch("/c", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(signal),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Counting is never allowed to get in the user's way.
  }
}
