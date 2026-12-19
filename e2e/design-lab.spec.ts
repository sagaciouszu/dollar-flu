import { expect, test } from "@playwright/test";

/*
 * The design lab (?proto) is a dev surface for A/B variants. This spec only
 * checks that it renders and stays inside the viewport - it is not part of a run.
 */
for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`the design lab renders both variants of each pair at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/?proto");
    await expect(page.getByRole("heading", { name: "Design iteration A/B" })).toBeVisible();
    for (const id of ["telegraph", "map", "primitive", "vaccine", "codex", "trust", "onboarding"]) {
      const section = page.locator(`#${id}`);
      await expect(section).toBeVisible();
      await expect(section.getByText("VARIANT A", { exact: true })).toBeVisible();
      await expect(section.getByText("VARIANT B", { exact: true })).toBeVisible();
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
