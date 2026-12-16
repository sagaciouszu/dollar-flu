import { expect, test } from "@playwright/test";

for (const width of [320, 600, 1008, 1280]) {
  test(`the board fits ${width}px with no page scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/");
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    }));
    expect(overflow.x).toBe(0);
    expect(overflow.y).toBe(0);
  });

  test(`the map field keeps a usable height at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/");
    // The field has no intrinsic height, so a squeezing rail collapses it to
    // its border: the floor is what keeps the map readable.
    const floor = width >= 1008 ? 160 : 120;
    const height = await page
      .locator(".map-field")
      .evaluate((element) => element.getBoundingClientRect().height);
    expect(height).toBeGreaterThanOrEqual(floor);
  });
}
