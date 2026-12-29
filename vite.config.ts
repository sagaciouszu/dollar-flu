/// <reference types="vitest/config" />
import { execSync } from "node:child_process";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** The commit this bundle was built from, shown in the footer. */
const gitCommit = (() => {
  try {
    const sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain", { encoding: "utf8" }).trim().length > 0;
    return dirty ? `${sha}+` : sha;
  } catch {
    return "unknown";
  }
})();

export default defineConfig({
  // Relative asset URLs so the build works from any GitHub Pages subpath
  // (https://<user>.github.io/<repo>/) without knowing the repo name.
  base: "./",
  define: { __GIT_COMMIT__: JSON.stringify(gitCommit) },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  server: { port: 5173, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    globals: true,
    // The Playwright suite is not a vitest suite: it runs in a real browser.
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
    // Full-horizon engine runs (a 720-day seek, two 365-day compare runs) take
    // 20-30s on a loaded machine; 20s made the suite flaky, not faster.
    testTimeout: 60_000,
    // The floor recorded on 2026-12-17 (88.25 / 75.77 / 87.01 / 89.88), set a
    // little below so the gate catches drops, not noise. Raise it as it climbs.
    coverage: {
      provider: "v8",
      thresholds: { statements: 88, branches: 75, functions: 87, lines: 89 },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes("node_modules/react")) return "react";
          if (id.includes("node_modules/recharts")) return "recharts";
          if (id.includes("node_modules/d3-geo") || id.includes("node_modules/topojson-client")) return "d3";
          if (id.includes("node_modules/@base-ui/react")) return "base_ui";
          if (id.includes("node_modules/@tabler/icons-react")) return "tabler_icons";
          if (id.includes("node_modules/zustand")) return "Zustand";
          return undefined;
        },
      },
    },
  },
});
