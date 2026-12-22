import { expect, test } from "@playwright/test";

/*
 * The design lab (?proto) is the concept review: every major surface, two or
 * three concepts each, every concept built and judged. This spec proves the
 * review is complete and stays inside the viewport - it is not part of a run.
 */
const SURFACES = [
  "glyphs",
  "shell",
  "queue",
  "file",
  "instruments",
  "map",
  "wire",
  "ledger",
  "verdict",
  "archive",
  "briefing",
  "dark-zone",
  "charts",
  "phone",
  "guard",
];

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`the concept review renders every surface at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/?proto");
    await expect(page.getByRole("heading", { name: "Design concept review" })).toBeVisible();
    for (const id of SURFACES) {
      const section = page.locator(`#${id}`);
      await expect(section).toBeVisible();
      expect(
        await section.locator("[data-concept]").count(),
        `surface ${id} has at least two concepts`,
      ).toBeGreaterThanOrEqual(2);
    }
    const concepts = page.locator("[data-concept]");
    const count = await concepts.count();
    expect(count).toBeGreaterThanOrEqual(46);
    for (let index = 0; index < count; index++) {
      const verdict = concepts
        .nth(index)
        .locator("dl")
        .filter({ hasText: "VERDICT" })
        .locator("dd")
        .last();
      await expect(verdict).toBeVisible();
      expect((await verdict.textContent())?.trim().length ?? 0).toBeGreaterThan(0);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
