/**
 * What can be checked without a browser about the site being usable by everyone (the plan's WCAG 2.2 AA rule):
 * the words a screen reader says, the bones of each page, and the contrast of every text colour.
 * The keyboard walk and the automatic checker are run in a real browser each time the screens change; see docs/accessibility.md.
 */

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { spokenSummary } from "./describe";
import { STEPS, stepHeading, stepTitle } from "./steps";

const PAGES = ["index.html", "check.html", "numbers.html", "proof.html", "coverage-calculator.html", "how-much-can-i-borrow.html", "global-cash-flow-calculator.html"];
const SCREENS = readdirSync("src/app").filter((name) => name.endsWith(".tsx"));
const read = (path: string) => readFileSync(path, "utf8");

describe("each step says where the user is", () => {
  it("has its own tab title, with its place in the four", () => {
    expect(STEPS.map(stepTitle)).toEqual([
      "Add your tax returns (step 1 of 4) - Lendro",
      "Check what we read (step 2 of 4) - Lendro",
      "About the loan (step 3 of 4) - Lendro",
      "Your results (step 4 of 4) - Lendro",
    ]);
  });

  it("the title uses the same words as the heading on the screen", () => {
    const screens = SCREENS.map((name) => read(`src/app/${name}`)).join("\n");
    for (const step of STEPS) expect(screens, step).toContain(`>${stepHeading(step)}</h1>`);
  });

  it("the page opens with the first step's title, before any script runs", () => {
    expect(read("check.html")).toContain(`<title>${stepTitle("Upload")}</title>`);
  });
});

describe("what a screen reader hears when the files have been read", () => {
  const ok = { ok: true, title: "Form 1120-S, 2025", detail: "", signal: { form: "1120-S" as const, year: 2025 } };
  const scan = { ok: false, title: "This file is a scan", detail: "", signal: { form: "other" as const, year: null } };

  it("says how many were read, and that nothing was uploaded", () => {
    expect(spokenSummary([ok, ok])).toBe("2 files read on this computer. Nothing was uploaded.");
  });

  it("names each file that needs a look", () => {
    expect(spokenSummary([ok, scan])).toBe("1 file read on this computer. Nothing was uploaded. 1 file needs a look: This file is a scan.");
    expect(spokenSummary([scan, { ...scan, title: "This file has a password" }])).toBe(
      "Nothing was uploaded. 2 files need a look: This file is a scan; This file has a password.",
    );
  });
});

describe("the bones of each page", () => {
  it.each(PAGES)("%s names its language, has a title and lets a phone zoom", (name) => {
    const page = read(name);
    expect(page).toContain('<html lang="en">');
    expect(page).toMatch(/<title>[^<]{10,}<\/title>/);
    expect(page).toContain('<meta name="viewport" content="width=device-width, initial-scale=1" />');
    expect(page).not.toMatch(/user-scalable|maximum-scale/);
  });

  it.each(["index.html", "numbers.html", "proof.html", "coverage-calculator.html", "how-much-can-i-borrow.html", "global-cash-flow-calculator.html"])("%s has one main part, one main heading and no skipped heading level", (name) => {
    const page = read(name);
    expect(page.match(/<main[\s>]/g)).toHaveLength(1);
    const levels = [...page.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 1), `heading ${i + 1}`).toBeLessThanOrEqual(1));
  });

  it.each(PAGES)("%s shows where the keyboard is", (name) => {
    expect(read(name)).toMatch(/a:focus-visible[^{]*\{outline:3px solid #0B6B4F/);
  });

  it("no screen or page takes the keyboard's outline away", () => {
    for (const text of [...PAGES.map(read), ...SCREENS.map((name) => read(`src/app/${name}`))]) {
      expect(text).not.toMatch(/outline:\s*(none|0)\b/);
    }
  });
});

/** Relative luminance and contrast ratio, as WCAG 2 defines them. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("text contrast", () => {
  const sources = [...PAGES.map(read), ...SCREENS.map((name) => read(`src/app/${name}`))].join("\n");
  const textColours = new Set([...sources.matchAll(/(?<![-\w])color:\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => m[1]!.toUpperCase()));
  // Not the thin grey bars and rules (5px high or less) drawn inside the front page's picture of a page: they carry no text.
  const backgrounds = new Set(
    [...sources.matchAll(/(?<!height: [1-5]px;[^"]{0,80})background(?:-color)?:\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => m[1]!.toUpperCase()),
  );
  backgrounds.add("#FFFFFF");

  it("the contrast sum is right on known pairs", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#767676", "#FFFFFF")).toBeCloseTo(4.54, 2);
  });

  it("every dark text colour reads at 4.5 to 1 or better on every light background the site uses", () => {
    // Lighter than the grey bars drawn inside the front page's picture of a page, which carry no text.
    const light = [...backgrounds].filter((c) => luminance(c) > 0.7);
    const dark = [...textColours].filter((c) => luminance(c) < 0.4);
    expect(light.length).toBeGreaterThan(3);
    expect(dark.length).toBeGreaterThan(3);
    for (const text of dark) for (const back of light) expect(contrast(text, back), `${text} on ${back}`).toBeGreaterThanOrEqual(4.5);
  });

  it("white text reads at 4.5 to 1 or better on the button green and the dark bar", () => {
    for (const back of ["#0B6B4F", "#0F1B2D"]) expect(contrast("#FFFFFF", back), back).toBeGreaterThanOrEqual(4.5);
  });
});
