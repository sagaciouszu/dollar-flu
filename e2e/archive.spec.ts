import { expect, test } from "@playwright/test";

test("the archive opens from the run menu and closes again", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();

  await page.getByRole("button").filter({ hasText: "···" }).first().click();
  await page.getByRole("menuitem", { name: "Archive" }).click();

  const dialog = page.getByRole("dialog", { name: /SHD ARCHIVE/i });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Close archive" }).click();
  await expect(dialog).toBeHidden();
});
