/**
 * The privacy claim, tested in a real browser the way /proof tells a user to test it.
 *
 * 1. Internet off: open the check, switch the network off, add made-up returns (one saved with form fields, one
 *    printed as text, and a personal return), and walk all four steps. The results must appear.
 * 2. Network watched: the same walk with the network on. Every request must go to Lendro's own address, and
 *    everything sent must be an allowed anonymous signal (worker/signal.js).
 *
 * Needs Playwright with a browser, from outside the repository, so it is not a dependency and not part of
 * `npm run check`:   npm run build && NODE_PATH=$(npm root -g) node tools/offline_check.mjs
 */

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { signalKey } from "../worker/signal.js";
import { serve } from "./serve_dist.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const returns = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "returns");
const FILES = [
  "harbor-street-bakery-1120s-2025-form-fields.pdf",
  "harbor-street-bakery-1120s-2024-printed-text.pdf",
  "harbor-street-bakery-1120s-2023-form-fields.pdf",
  "harbor-street-owner-1040-2025-form-fields.pdf",
  "harbor-street-owner-1040-2024-printed-text.pdf",
  "harbor-street-owner-1040-2023-form-fields.pdf",
].map((name) => path.join(returns, name));

const failures = [];
const expect = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

async function walk(page) {
  await page.locator('input[type="file"]').first().setInputFiles(FILES);
  await page.getByText("6 files read on this computer").first().waitFor({ timeout: 20_000 });
  await page.getByRole("button", { name: "Check the numbers" }).click();
  await page.getByRole("button", { name: "Next: the loan" }).click();
  await page.getByLabel(/^Amount/).first().fill("1000000");
  await page.getByLabel(/^Interest rate/).fill("9.5");
  await page.getByLabel(/^Term/).fill("10");
  await page.getByRole("button", { name: "See my results" }).click();
  await page.getByRole("heading", { level: 1, name: "Your results" }).waitFor({ timeout: 10_000 });
  return page.locator("main").innerText();
}

const { address, stop } = await serve();
const browser = await chromium.launch();
try {
  // 1. Internet off.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${address}/check`, { waitUntil: "networkidle" });
    await context.setOffline(true);
    const results = await walk(page).catch((error) => `did not finish: ${error.message.split("\n")[0]}`);
    expect(/\d\.\d\dx/.test(results), "with the internet off, the four steps finish and show a coverage figure");
    if (results.startsWith("did not finish")) console.log(`     ${results}`);
    await context.close();
  }

  // 2. Network watched.
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const seen = [];
    page.on("request", (request) => seen.push({ method: request.method(), url: request.url(), sent: request.postData() }));
    await page.goto(`${address}/check`, { waitUntil: "networkidle" });
    const loaded = seen.length;
    const results = await walk(page);
    await page.waitForTimeout(500);
    expect(/\d\.\d\dx/.test(results), "with the network on, the same walk finishes");
    expect(seen.every((r) => r.url.startsWith(`${address}/`)), "every request goes to Lendro's own address");
    const afterLoad = seen.slice(loaded);
    expect(afterLoad.length > 0 && afterLoad.every((r) => r.method === "POST" && new URL(r.url).pathname === "/c"), "once the page has opened, the only requests are signals to /c");
    const sent = seen.filter((r) => r.sent !== null);
    expect(sent.every((r) => signalKey(JSON.parse(r.sent)) !== null), "everything sent is an allowed anonymous signal");
    console.log(`     sent: ${[...new Set(sent.map((r) => r.sent))].join("  ")}`);
    const first = await page.request.get(`${address}/check`);
    expect((first.headers()["content-security-policy"] ?? "").includes("connect-src 'self'"), "the page arrives with its security policy");
    expect(first.headers()["set-cookie"] === undefined && (await context.cookies()).length === 0, "no cookie is set");
    await context.close();
  }
} finally {
  await browser.close();
  stop();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} failed.`);
  process.exit(1);
}
console.log("\nAll passed.");
