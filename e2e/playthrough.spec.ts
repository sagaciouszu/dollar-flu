import { expect, type Page, test } from "@playwright/test";

/*
 * The whole loop in a browser: a run advances, a file opens, an order is
 * issued (from the desk and from the map board), the start state round-trips
 * through share codes and saved scenarios, and the run ends at the verdict.
 */

const advance = (page: Page) => page.getByRole("button", { name: /^advance/i }).first();
const issueBar = (page: Page) => page.locator('[data-testid="issue-bar"]');
const receipt = (page: Page) => page.locator(".op-receipt");
const dayLeft = (page: Page) => page.locator(".op-yearline .left");

const WIDTHS = [
  { label: "desktop", width: 1280, height: 800 },
  { label: "phone", width: 390, height: 844 },
];

async function boot(
  page: Page,
  { width = 1280, height = 800 }: { width?: number; height?: number } = {},
) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => {
    window.localStorage.setItem("dollar-flu:briefing-seen", "1");
    // An order keeps the day, so its receipt stays readable.
    window.localStorage.setItem("dollar-flu:auto-advance", "0");
  });
  await page.goto("/");
}

/** Issue the open file's order: a standing order is held, a measure pressed. */
async function issueOpenOrder(page: Page) {
  const bar = issueBar(page);
  await expect(bar).toBeVisible();
  const hold = bar.locator("[data-hold-id]");
  if ((await hold.count()) > 0) {
    await hold.first().hover();
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
  } else {
    await bar.getByRole("button").first().click();
  }
  await expect(receipt(page)).toBeVisible();
  await expect(receipt(page)).toContainText("Issued");
}

/**
 * A start state with one scripted standing order at day 0 on a borough, so a
 * map pin exists before the first day is played.
 */
function mapSeed(): string {
  const scenario = {
    v: 2,
    name: "map order",
    createdAt: new Date(0).toISOString(),
    config: {
      seed: 7,
      startDate: "2026-01-01",
      params: {
        r0: 2.4,
        incubationDays: 5,
        infectiousDays: 7,
        cfr: 0.02,
        cfrOverwhelmed: 0.06,
        hospFraction: 0.08,
        hospDays: 10,
        capacityPer100k: 30,
      },
      interventions: [],
      autoResponse: "off",
      initialInfections: 40,
      seedLocation: "US-NY-NYC-BK",
      responseLagDays: 0,
      panicBehavior: false,
      script: [
        {
          id: "map-order-check",
          day: 0,
          level: 1,
          patch: "US-NY-NYC-BK",
          title: "Map order check",
          body: "A scripted decision on the board, carrying one standing order.",
          severity: "warning",
          actions: ["order-lockdown"],
        },
      ],
    },
  };
  return `DF1.${Buffer.from(JSON.stringify(scenario)).toString("base64url")}`;
}

for (const { label, width, height } of WIDTHS) {
  test(`${label}: a run advances, a file opens and its order is issued`, async ({ page }) => {
    await boot(page, { width, height });
    const before = await dayLeft(page).textContent();
    for (let index = 0; index < 3; index++) {
      await advance(page).click();
      await page.waitForTimeout(150);
    }
    await expect(dayLeft(page)).not.toHaveText(before ?? "");

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Space");
    await expect(page.locator("#decision-title")).toBeVisible();
    await issueOpenOrder(page);
    // The order closed the file and kept the day: no new file took its place.
    await expect(page.locator("#decision-title")).toHaveCount(0);
  });

  test(`${label}: a borough pin opens its file and the order is placed from the board`, async ({
    page,
  }) => {
    await boot(page, { width, height });
    await page.goto(`/?seed=${mapSeed()}`);
    const pinned = page.locator('.q-boro[aria-label*="opens"]').first();
    await expect(pinned).toBeVisible();
    await pinned.click();
    await expect(page.locator("#decision-title")).toBeVisible();
    await issueOpenOrder(page);
  });
}

test("share codes and saved start states round-trip", async ({ page }) => {
  await boot(page);
  await page.getByRole("button", { name: "Sandbox settings" }).click();
  const settings = page.getByRole("dialog", { name: /SANDBOX SETTINGS/i });
  await expect(settings).toBeVisible();
  await settings.getByRole("tab", { name: "Scenario" }).click();

  const share = settings.getByLabel("Share code");
  const code1 = await share.inputValue();
  expect(code1.startsWith("DF1.")).toBe(true);

  const importField = settings.getByLabel("Start state code to load");
  await importField.fill(code1);
  await settings.getByRole("button", { name: "Load", exact: true }).click();
  await expect(page.getByText('Loaded "current run"').first()).toBeVisible();
  const code2 = await share.inputValue();
  // The code is a fixed point after one load: decode(encode(x)) re-encodes to itself.
  await importField.fill(code2);
  await settings.getByRole("button", { name: "Load", exact: true }).click();
  await expect.poll(async () => share.inputValue()).toBe(code2);

  await settings.getByRole("button", { name: "Save start state" }).click();
  const saveDialog = page.getByRole("dialog", { name: /SAVE START STATE/i });
  await saveDialog.getByLabel("Scenario name").fill("audit round trip");
  await saveDialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Scenario saved").first()).toBeVisible();
  const row = settings.locator("li", { hasText: "audit round trip" });
  await row.getByRole("button", { name: "Load" }).click();
  await expect(page.getByText('Loaded "audit round trip"').first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[role=dialog]")).toHaveCount(0);
});

test("a run ends at the verdict and rewinds to its start", async ({ page }) => {
  await boot(page);
  const start = await dayLeft(page).textContent();
  // Advance walks the watch line, not the clock: the day turns when the walk
  // crosses midnight, so it takes a few steps.
  for (let index = 0; index < 3; index++) {
    await advance(page).click();
    await page.waitForTimeout(150);
  }
  await expect(dayLeft(page)).not.toHaveText(start ?? "");

  await page.getByRole("button", { name: "Run menu" }).click();
  await page.getByRole("menuitem", { name: "Abandon run" }).click();
  const verdict = page.getByRole("dialog", { name: /RUN VERDICT/i });
  await expect(verdict).toBeVisible();
  await expect(verdict.getByText(/RANK [SABCD]/).first()).toBeVisible();

  await verdict.getByRole("button", { name: "Rewind the run to its start" }).click();
  await expect(page.locator("[role=dialog]")).toHaveCount(0);
  await expect(dayLeft(page)).toHaveText(start ?? "");
});
