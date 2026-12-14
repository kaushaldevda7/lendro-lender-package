import { defineConfig } from "vitest/config";

export default defineConfig({
  // JSX is compiled for Preact, the same as tsconfig.json says.
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      // The front page, the check itself, and the two plain pages that explain it.
      input: { index: "index.html", check: "check.html", numbers: "numbers.html", proof: "proof.html" },
    },
  },
  test: {
    include: ["src/**/*.test.ts", "worker/**/*.test.ts"],
    environment: "node",
  },
});
