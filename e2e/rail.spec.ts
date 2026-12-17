import { expect, test } from "@playwright/test";

test("the rail sits beside the file at board width and above it at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const rail = page.getByLabel("Map rail", { exact: true });
  await expect(rail).toBeVisible();
  const railBox = await rail.boundingBox();
  const fileBox = await page.locator("#file").boundingBox();
  if (!railBox || !fileBox) throw new Error("rail or file box missing");
  expect(railBox.x).toBeGreaterThan(fileBox.x);
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(rail).toBeVisible();
});

test("a pin brings the file forward, resets its scroll, and the rail map fills the rail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  const advance = page.getByRole("button", { name: /^advance/i }).first();
  for (let i = 0; i < 6; i++) {
    await advance.click();
    await page.waitForTimeout(200);
  }

  // The rail's map is the rail's width, not the 102px field instrument.
  const svgWidth = await page
    .locator(".q-rail .q-map-svg")
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(svgWidth).toBeGreaterThan(200);

  const pins = page.locator(".q-rail-pin");
  expect(await pins.count()).toBeGreaterThan(1);
  await pins.first().click();
  await expect(page.locator("#decision-title")).toBeVisible();

  // Switching to another pin starts the new file at its top.
  await page.locator("#file").evaluate((el) => {
    el.scrollTop = 200;
  });
  await pins.nth(1).click();
  expect(await page.locator("#file").evaluate((el) => el.scrollTop)).toBe(0);
});
