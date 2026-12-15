import { defineConfig } from "vitest/config";

export default defineConfig({
  // JSX is compiled for Preact, the same as tsconfig.json says.
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      // The front page, the check itself, the two plain pages that explain it, and the free calculator.
      input: { index: "index.html", check: "check.html", numbers: "numbers.html", proof: "proof.html", "coverage-calculator": "coverage-calculator.html" },
    },
  },
  test: {
    include: ["src/**/*.test.ts", "worker/**/*.test.ts"],
    environment: "node",
  },
});
