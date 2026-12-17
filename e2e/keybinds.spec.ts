import { expect, test } from "@playwright/test";

test("the keycap sheet opens at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();

  await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
  const dialog = page.getByRole("dialog", { name: /KEYBINDS/i });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("ADVANCE")).toBeVisible();
});
