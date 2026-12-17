import { expect, test } from "@playwright/test";

for (const width of [320, 600, 860, 861, 1008, 1280]) {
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
}
