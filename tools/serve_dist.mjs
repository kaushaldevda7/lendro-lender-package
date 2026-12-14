/**
 * Serves the built pages in dist through the real service code (worker/index.js), on this computer only.
 * The files and the counter are stand-ins, so the pages get the same security headers as on Cloudflare.
 * Used by tools/offline_check.mjs. Run `npm run build` first.
 */

import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import service from "../worker/index.js";

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".pdf": "application/pdf" };

async function builtFile(request) {
  const asked = new URL(request.url).pathname;
  const name = asked === "/" ? "/index.html" : asked;
  for (const candidate of [name, `${name}.html`]) {
    try {
      const body = await readFile(path.join(dist, candidate));
      return new Response(body, { headers: { "Content-Type": TYPES[path.extname(candidate)] ?? "application/octet-stream" } });
    } catch {
      // Try the next name.
    }
  }
  return new Response("Not found", { status: 404 });
}

/** Starts the server. Returns its address and a function that stops it. */
export function serve(port = 8788) {
  const env = {
    ASSETS: { fetch: builtFile },
    COUNTS: { prepare: () => ({ bind: () => ({ run: async () => ({}) }) }) },
  };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const request = new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers, body: hasBody ? Buffer.concat(chunks) : undefined });
    const answer = await service.fetch(request, env);
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ address: `http://localhost:${port}`, stop: () => server.close() })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { address } = await serve();
  console.log(`Serving dist at ${address}`);
}
