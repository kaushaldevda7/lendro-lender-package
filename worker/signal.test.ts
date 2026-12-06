import { describe, expect, it } from "vitest";
// @ts-expect-error The Worker is plain JavaScript, so it deploys without a build step.
import { signalKey } from "./signal.js";

describe("the anonymous step signal", () => {
  it("accepts a step name on its own", () => {
    expect(signalKey({ e: "visit" })).toBe("visit");
    expect(signalKey({ e: "price" })).toBe("price");
  });

  it("accepts a file event with a form and a tax year from the lists", () => {
    expect(signalKey({ e: "file_read", form: "1120-S", year: 2025 })).toBe("file_read:1120-S:2025");
    expect(signalKey({ e: "file_unreadable", form: "other", year: 2023 })).toBe("file_unreadable:other:2023");
  });

  it("refuses anything that could carry a document, a name or a number", () => {
    expect(signalKey({ e: "review", amount: 1_000_000 })).toBeNull();
    expect(signalKey({ e: "review", form: "1040" })).toBeNull();
    expect(signalKey({ e: "file_read", form: "Harbor Street Bakery", year: 2025 })).toBeNull();
    expect(signalKey({ e: "file_read", form: "1040", year: 248_500 })).toBeNull();
    expect(signalKey({ e: "file_read", form: "1040", year: 2025.5 })).toBeNull();
    expect(signalKey({ e: "anything else" })).toBeNull();
    expect(signalKey({ e: "file_read", form: "1040", year: 2025, note: "x" })).toBeNull();
  });

  it("refuses bodies that are not a plain object", () => {
    expect(signalKey(null)).toBeNull();
    expect(signalKey("visit")).toBeNull();
    expect(signalKey(["visit"])).toBeNull();
    expect(signalKey(undefined)).toBeNull();
  });
});
