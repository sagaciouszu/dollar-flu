import { expect, test } from "@playwright/test";

const WIDTHS = [320, 600, 860, 861, 1008, 1280];

async function box(page: import("@playwright/test").Page, selector: string) {
  const value = await page.locator(selector).first().boundingBox();
  if (!value) throw new Error(`no box for ${selector}`);
  return value;
}

test("the dock sits beside the map at board width and below it on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const main = await box(page, "#main");
  const map = await box(page, ".q-map");
  const file = await box(page, "#file");
  // The map is the hero on the left; the dock is the right edge.
  expect(file.x).toBeGreaterThanOrEqual(map.x + map.width);
  // The dock spans the whole field column, from the top of main to its
  // content bottom, so nothing in the field row can clip unseen.
  const padBottom = await page
    .locator("#main")
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).paddingBottom));
  expect(file.y).toBeLessThanOrEqual(main.y + 1);
  expect(file.y + file.height).toBeGreaterThanOrEqual(main.y + main.height - padBottom - 1);

  await page.setViewportSize({ width: 320, height: 760 });
  await expect
    .poll(async () => {
      const band = await box(page, ".q-map");
      const dock = await box(page, "#file");
      return dock.y - (band.y + band.height);
    })
    .toBeGreaterThanOrEqual(0);
});

test("a long document scrolls inside the dock, never the page", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("dollar-flu:text-scale", "larger"));
  await page.setViewportSize({ width: 861, height: 600 });
  await page.goto("/");

  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  // The closed dialog leaves the DOM after its exit: SPACE is ignored while it lingers.
  await expect(page.locator("[role=dialog]")).toHaveCount(0);

  // At the narrowest board width the field keeps real height and the wire
  // tally stays inside the viewport instead of clipping below it.
  const map = await box(page, ".q-map");
  expect(map.height).toBeGreaterThan(0);
  const tally = await box(page, ".q-wire-tally");
  expect(tally.y).toBeGreaterThanOrEqual(0);
  expect(tally.y + tally.height).toBeLessThanOrEqual(600);

  // SPACE in the head walks to the earliest open transmission and opens it.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.locator("#decision-title")).toBeVisible();

  const dock = page.locator("#file");
  const metrics = await dock.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(overflow).toBe(0);
});

test("the readout header fits the real dock at 125% text scale", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("dollar-flu:text-scale", "larger"));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.dataset.textScale)).toBe("larger");

  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  await expect(page.locator("[role=dialog]")).toHaveCount(0);

  // SPACE walks to the earliest unread transmission and opens it in the dock.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.locator("#decision-title")).toBeVisible();

  // The dock is clamp(380px, 32vw, 480px) at board width, not the phone width.
  const dock = await box(page, "#file");
  expect(dock.width).toBeGreaterThanOrEqual(380);
  expect(dock.width).toBeLessThanOrEqual(480);

  // Walk a few transmissions: the header must fit the dock on every one, and
  // the long ones must scroll the dock instead of the page.
  let overflowed = 0;
  for (let index = 0; index < 6; index++) {
    const header = await page.locator(".op-sh-top").evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(header.scrollWidth).toBeLessThanOrEqual(header.clientWidth);

    const fields = await page.locator(".op-sh-fields").evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(fields.scrollWidth).toBeLessThanOrEqual(fields.clientWidth);

    const metrics = await page.locator("#file").evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    if (metrics.scrollHeight > metrics.clientHeight) overflowed += 1;

    await page.keyboard.press("Escape");
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    if (index < 5) {
      await page.keyboard.press("Space");
      await expect(page.locator("#decision-title")).toBeVisible();
    }
  }
  expect(overflowed).toBeGreaterThan(0);
});

for (const width of WIDTHS) {
  test(`the shell does not scroll the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
    );
    expect(overflow).toBe(0);
  });
}
