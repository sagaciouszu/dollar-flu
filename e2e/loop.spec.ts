import { expect, test } from "@playwright/test";

test("a filed transmission opens, links its archive and the clock advances", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  // The closed dialog leaves the DOM after its exit: SPACE is ignored while it lingers.
  await expect(page.locator("[role=dialog]")).toHaveCount(0);

  const left = page.locator(".op-yearline .left");
  const before = await left.textContent();

  // Let a few days file some transmissions.
  const advance = page.getByRole("button", { name: /^advance/i }).first();
  for (let i = 0; i < 3; i++) {
    await advance.click();
    await page.waitForTimeout(300);
  }
  await expect(left).not.toHaveText(before ?? "");

  // Clear whatever the walk left open, then SPACE walks to the next unread
  // transmission and opens it. The walk crosses midnight now, so the open
  // file is whichever transmission is next, not a fixed report-page stop.
  await page.keyboard.press("Escape");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.locator("#decision-title")).toBeVisible();

  // The open file links its archive entry.
  await page.getByRole("button", { name: "Read the archive entry" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[role=dialog]")).toHaveCount(0);

  // The clock keeps moving after the loop: one more advance loses a day.
  const afterLoop = await left.textContent();
  await advance.click();
  await expect(left).not.toHaveText(afterLoop ?? "");
});
