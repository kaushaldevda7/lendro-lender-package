/**
 * The page "See for yourself that your documents stay on your computer" (/proof) makes claims about what the site
 * sends. Each claim is held here against the code, so the page cannot say one thing while the code does another.
 * The same claims are tested in a real browser by tools/offline_check.mjs.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error The Worker is plain JavaScript, so it deploys without a build step.
import { SECURITY_HEADERS as HEADERS } from "../../worker/index.js";
// @ts-expect-error The same.
import { EVENTS as EVENT_LIST, FORMS as FORM_LIST, signalKey as key } from "../../worker/signal.js";

const SECURITY_HEADERS = HEADERS as Record<string, string>;
const EVENTS = EVENT_LIST as string[];
const FORMS = FORM_LIST as string[];
const signalKey = key as (body: unknown) => string | null;

const read = (path: string) => readFileSync(path, "utf8");
const page = read("proof.html");
const PLAIN_PAGES = ["index.html", "numbers.html", "proof.html"];

/** Every source file that runs in the browser or in the service, without the tests. */
function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === "testdata" || entry.name === "testing" ? [] : sourceFiles(path);
    return /\.(ts|tsx|js)$/.test(entry.name) && !entry.name.includes(".test.") ? [path] : [];
  });
}

describe("the page that says how to test the privacy claim", () => {
  it("shows the security policy exactly as the service sends it", () => {
    expect(page).toContain(`>${SECURITY_HEADERS["Content-Security-Policy"]}</pre>`);
  });

  it("the policy lets a page load code from, and talk to, Lendro's own address only", () => {
    const policy = SECURITY_HEADERS["Content-Security-Policy"];
    for (const part of ["default-src 'self'", "script-src 'self'", "worker-src 'self'", "connect-src 'self'", "form-action 'self'"]) expect(policy).toContain(part);
    expect(policy).not.toMatch(/https?:|\*/);
  });

  it("lists every signal and every form name the service accepts, and no other", () => {
    const listed = [...page.matchAll(/<code>([^<]+)<\/code>/g)].map((m) => m[1]);
    for (const name of [...EVENTS, ...FORMS]) expect(listed, name).toContain(name);
    const known = [...EVENTS, ...FORMS, "c", "check", "Content-Security-Policy"];
    expect(listed.filter((name) => !known.includes(name!))).toEqual([]);
  });

  it("the examples of what is sent are signals the service accepts", () => {
    const examples = [...page.matchAll(/<code class="sent">([^<]+)<\/code>/g)].map((m) => m[1]!);
    expect(examples.length).toBeGreaterThanOrEqual(2);
    for (const example of examples) expect(signalKey(JSON.parse(example)), example).not.toBeNull();
  });

  it("the service refuses a signal that carries anything else", () => {
    expect(signalKey({ e: "review", name: "Harbor Street Bakery LLC" })).toBeNull();
    expect(signalKey({ e: "file_read", form: "1120-S", year: 2025, income: 184_200 })).toBeNull();
    expect(signalKey({ e: "file_read", form: "harbor-street.pdf", year: 2025 })).toBeNull();
    expect(signalKey({ e: "file_read", form: "1120-S", year: 184_200 })).toBeNull();
  });

  it("uses the words on the buttons it names", () => {
    const results = read("src/app/ResultsStep.tsx");
    for (const words of ["Save this check", "Delete them from this browser now"]) {
      expect(page).toContain(words);
      expect(results).toContain(words);
    }
  });

  it("makes none of the claims the site must not make", () => {
    expect(page).not.toMatch(/bank-grade|approved by lenders|SBA-compliant|\baccurate\b|guarantee|military|unhackable|100%/i);
    expect(page).not.toMatch(/\bAI\b|chatbot|ChatGPT/);
  });
});

describe("what the code can send", () => {
  const files = [...sourceFiles("src"), ...sourceFiles("worker")];

  it("the browser code talks to the network in four places, all at Lendro's own address", () => {
    const calls = files
      .filter((path) => path.startsWith("src"))
      .flatMap((path) => read(path).split("\n").filter((line) => /\bfetch(er)?\(/.test(line) && !line.trim().startsWith("*") && !line.trim().startsWith("//")).map((line) => `${path}: ${line.trim()}`));
    expect(calls.map((call) => call.split(":")[0])).toEqual(["src/app/Upload.tsx", "src/app/held.ts", "src/app/held.ts", "src/app/signal.ts"]);
    // The made-up sample files, the payment question, the refund, and the step signal.
    expect(calls[0]).toContain("s.url().then((address) => fetch(address))");
    expect(calls[1]).toContain("fetcher(`/paid?id=${encodeURIComponent(id)}`");
    expect(calls[2]).toContain("fetcher(`/refund?id=${encodeURIComponent(id)}`");
    expect(calls[3]).toContain('fetch("/c"');
  });

  it("the signal carries an event, a form name and a year, and nothing else", () => {
    const signal = read("src/app/signal.ts");
    expect(signal).toContain("body: JSON.stringify(signal)");
    expect(signal).toMatch(/\{ e: "visit" \| "upload" \| "review" \| "loan" \| "results" \| "price" \}/);
    expect(signal).toMatch(/\{ e: "file_read" \| "file_unreadable"; form: "1040" \| "1120" \| "1120-S" \| "1065" \| "K-1" \| "other"; year: number \}/);
  });

  it("uses no other way to send anything, and no cookie", () => {
    for (const path of files) {
      expect(read(path), path).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|EventSource|RTCPeerConnection|document\.cookie|Set-Cookie/);
    }
  });

  it("names no outside address in code that runs next to a return", () => {
    // thresholds.ts is left out: it names the source of each lending rule, as text that nothing opens.
    for (const path of files.filter((name) => name.startsWith("src") && name !== join("src", "engine", "thresholds.ts"))) {
      const outside = [...read(path).matchAll(/https?:\/\/[^\s"'`)]+/g)].map((m) => m[0]).filter((address) => !/^http:\/\/(www\.w3\.org|schemas\.openxmlformats\.org|schemas\.microsoft\.com|purl\.org)\//.test(address));
      expect(outside, path).toEqual([]);
    }
  });

  it("no page loads a script, style, font or picture from an outside address", () => {
    for (const name of [...PLAIN_PAGES, "check.html", "coverage-calculator.html", "how-much-can-i-borrow.html", "global-cash-flow-calculator.html"]) {
      expect(read(name), name).not.toMatch(/(src|srcset)="(https?:)?\/\/|<link[^>]+href="(https?:)?\/\/|@import|url\((["']?)(https?:)?\/\//);
    }
  });

  it("the pages that do not open a return run no script at all", () => {
    for (const name of PLAIN_PAGES) expect(read(name), name).not.toMatch(/<script/i);
  });
});

describe("the check goes on working with the internet switched off", () => {
  it("the part that reads a PDF is started when the check opens, not when the first file is added", () => {
    expect(read("src/app/main.tsx")).toMatch(/^startReader\(\);$/m);
    expect(read("src/app/openPdf.ts")).toContain("worker: reader ?? undefined");
  });

  it("every plain page links to the page that says how to test it", () => {
    for (const name of [...PLAIN_PAGES, "coverage-calculator.html", "how-much-can-i-borrow.html", "global-cash-flow-calculator.html"]) expect(read(name), name).toContain('<a href="/proof"');
  });

  it("the front page tells the test the way it works: open the check first, then switch off", () => {
    expect(read("index.html")).toContain("open the check, switch off your internet, then add your returns");
  });
});
