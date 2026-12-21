import path from "node:path";
import { expect, test } from "@playwright/test";

const AXE_PATH = path.resolve("node_modules/axe-core/axe.min.js");

async function violationsOf(page: import("@playwright/test").Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE_PATH });
  return page.evaluate(async () => {
    const results = await (
      window as unknown as {
        axe: {
          run: (el: Document) => Promise<{
            violations: Array<{ id: string; impact: string | null; nodes: unknown[] }>;
          }>;
        };
      }
    ).axe.run(document);
    return results.violations.map(
      (violation) => violation.id + " [" + violation.impact + "] x" + violation.nodes.length,
    );
  });
}

test("the board has no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  const found = await violationsOf(page);
  const serious = found.filter((line) => !line.includes("[minor]"));
  expect(serious).toEqual([]);
});

test("the open file and the archive have no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  const advance = page.getByRole("button", { name: /^advance/i }).first();
  for (let i = 0; i < 3; i++) {
    await advance.click();
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  const fileFound = (await violationsOf(page)).filter((line) => !line.includes("[minor]"));
  expect(fileFound).toEqual([]);

  await page.keyboard.press("Escape");
  await page.getByRole("button").filter({ hasText: "···" }).first().click();
  await page.getByRole("menuitem", { name: "Archive" }).click();
  const archiveFound = (await violationsOf(page)).filter((line) => !line.includes("[minor]"));
  expect(archiveFound).toEqual([]);
});

test("the design lab has no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?proto");
  // The route is lazy: wait for its heading before auditing.
  await expect(page.getByRole("heading", { name: "Design concept review" })).toBeVisible();
  const found = (await violationsOf(page)).filter((line) => !line.includes("[minor]"));
  expect(found).toEqual([]);
});

test("the settings dialog has no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  await page.getByRole("button", { name: /sandbox settings/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The chrome carries a key hint for the close action.
  await expect(dialog.getByText("ESC", { exact: true })).toBeVisible();
  const found = (await violationsOf(page)).filter((line) => !line.includes("[minor]"));
  expect(found).toEqual([]);
});

test("the command palette has no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (await briefing.isVisible().catch(() => false)) await briefing.click();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  const found = (await violationsOf(page)).filter((line) => !line.includes("[minor]"));
  expect(found).toEqual([]);
});
