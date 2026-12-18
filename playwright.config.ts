import { defineConfig, devices } from "@playwright/test";

/**
 * The phone profile the mobile spec runs under: a 390x844 viewport with touch,
 * as an iPhone-class browser sees the desk. Kept a plain descriptor (not
 * devices["iPhone 13"]) because the suite runs on Chromium.
 */
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:5199" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
    { name: "phone", use: { ...PHONE }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    command: "~/.bun/bin/bun run dev -- --host 127.0.0.1 --port 5199",
    url: "http://127.0.0.1:5199",
    reuseExistingServer: true,
  },
});
