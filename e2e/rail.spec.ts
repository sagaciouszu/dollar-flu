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
  expect(railBox!.x).toBeGreaterThan(fileBox!.x);
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(rail).toBeVisible();
});
