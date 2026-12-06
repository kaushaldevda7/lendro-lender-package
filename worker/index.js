/**
 * Lendro's small service. It serves the built page and counts anonymous step signals.
 * It never receives a document or a number from one: see signal.js.
 *
 * Binding: COUNTS (D1 database). The built index.html is uploaded beside this file as the text module page.html.
 */

import page from "./page.html";
import { signalKey } from "./signal.js";

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

function respond(body, status, headers) {
  return new Response(body, { status, headers: { ...SECURITY_HEADERS, ...headers } });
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

    if (url.pathname === "/" && request.method === "GET") {
      return respond(page, 200, { "Content-Type": "text/html; charset=utf-8" });
    }

    return respond("Not found", 404, { "Content-Type": "text/plain; charset=utf-8" });
  },
};
