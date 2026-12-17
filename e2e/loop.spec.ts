import { expect, test } from "@playwright/test";

test("a filed transmission opens, links its archive and the clock advances", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();

  // Let a few days file some transmissions.
  const advance = page.getByRole("button", { name: /^advance/i }).first();
  for (let i = 0; i < 3; i++) {
    await advance.click();
    await page.waitForTimeout(300);
  }

  // SPACE in the head walks to the earliest open transmission.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: /Triage note, Mount Sinai/i })).toBeVisible();

  // The open file links its archive entry.
  await page.getByRole("button", { name: "Read the archive entry" }).click();
  await page.waitForTimeout(600);
  const dialogs = await page.getByRole("dialog").allInnerTexts();
  const sections = await page
    .locator("section")
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-label") ?? el.className.slice(0, 30)),
    );
  console.log("DIALOGS>>> " + JSON.stringify(dialogs.map((d) => (d ?? "").slice(0, 80))));
  console.log("SECTIONS>>> " + JSON.stringify(sections));

  // The clock moves: the year readout loses a day.
  await page.keyboard.press("Escape");
  const left = page.locator(".op-yearline .left");
  const before = await left.textContent();
  await advance.click();
  await expect(left).not.toHaveText(before ?? "");
});
