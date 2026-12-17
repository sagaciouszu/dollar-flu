import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:5199" },
  webServer: {
    command: "~/.bun/bin/bun run dev -- --host 127.0.0.1 --port 5199",
    url: "http://127.0.0.1:5199",
    reuseExistingServer: true,
  },
});
