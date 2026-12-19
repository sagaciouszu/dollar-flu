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

test("the condition readout settles once on a rung change and stays still under reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  const cond = page.locator('[data-readout="condition"]').first();
  const animation = () => cond.evaluate((el) => getComputedStyle(el).animationName);
  // One 200ms settle on mount and on every rung change (the element is keyed
  // by the condition id), never a loop.
  expect(await animation()).toBe("cond-settle");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animation()).toBe("none");
});
