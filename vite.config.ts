import { defineConfig } from "vitest/config";

export default defineConfig({
  // JSX is compiled for Preact, the same as tsconfig.json says.
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      // Two pages: the front page, and the check itself.
      input: { index: "index.html", check: "check.html", numbers: "numbers.html" },
    },
  },
  test: {
    include: ["src/**/*.test.ts", "worker/**/*.test.ts"],
    environment: "node",
  },
});
