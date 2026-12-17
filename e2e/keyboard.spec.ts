import { expect, test } from "@playwright/test";

test("the core loop is playable with the keyboard alone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");

  // The briefing takes focus when it opens: Escape is the keyboard way out.
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  await expect(briefing).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(briefing).toBeHidden();

  // SPACE in the head walks to the earliest open transmission.
  await page.keyboard.press("Space");
  const title = page.locator("#decision-title");
  await expect(title).toBeVisible();

  // ESC closes the file again: the loop never needs the mouse.
  await page.keyboard.press("Escape");
  await expect(title).toBeHidden();
});
