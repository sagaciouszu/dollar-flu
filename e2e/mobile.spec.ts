import { expect, type Page, test } from "@playwright/test";

/*
 * Phone playability. This file runs only in the "phone" project
 * (390x844, hasTouch, isMobile) configured in playwright.config.ts.
 */

const advance = (page: Page) => page.getByRole("button", { name: /^advance/i }).first();
const issueBar = (page: Page) => page.locator('[data-testid="issue-bar"]');

async function closeBriefing(page: Page) {
  const briefing = page.getByRole("button", { name: "CLOSE BRIEFING" });
  if (!(await briefing.isVisible().catch(() => false))) return;
  // The dialog unmounts as the tap lands, so the tap itself can race the
  // detach: dispatch the activation and fall back to Escape.
  await briefing.dispatchEvent("click").catch(() => {});
  if ((await page.locator("[role=dialog]").count()) > 0) await page.keyboard.press("Escape");
  await expect(page.locator("[role=dialog]")).toHaveCount(0);
}

async function boot(page: Page) {
  await page.goto("/");
  await closeBriefing(page);
}

/**
 * Open a transmission that carries orders. The desk files one after a couple
 * of days; SPACE is the game's own "walk to the earliest unread" shortcut.
 */
async function openOrderedDecision(page: Page) {
  await boot(page);
  for (let index = 0; index < 2; index++) {
    await advance(page).tap();
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.locator("#decision-title")).toBeVisible();
  await expect(issueBar(page)).toBeVisible();
}

/**
 * A share-code run with one scripted standing order at day 0, so the
 * hold-to-confirm control can be exercised without playing to day 30.
 */
function holdSeed(): string {
  const scenario = {
    v: 2,
    name: "phone hold check",
    createdAt: new Date(0).toISOString(),
    config: {
      seed: 7,
      startDate: "2026-01-01",
      params: {
        r0: 2.4,
        incubationDays: 5,
        infectiousDays: 7,
        cfr: 0.02,
        cfrOverwhelmed: 0.06,
        hospFraction: 0.08,
        hospDays: 10,
        capacityPer100k: 30,
      },
      interventions: [],
      autoResponse: "off",
      initialInfections: 40,
      seedLocation: "US-NY-NYC-MN",
      responseLagDays: 0,
      panicBehavior: false,
      script: [
        {
          id: "phone-hold-check",
          day: 0,
          level: 1,
          patch: "US-NY-NYC-MN",
          title: "Standing order check",
          body: "A scripted decision carrying one standing order.",
          severity: "warning",
          actions: ["order-lockdown"],
        },
      ],
    },
  };
  return `DF1.${Buffer.from(JSON.stringify(scenario)).toString("base64url")}`;
}

test("the issue bar of an open order stays inside the phone viewport", async ({ page }) => {
  await openOrderedDecision(page);
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  // Nothing was scrolled to bring the bar into view.
  expect(await page.locator("#file").evaluate((element) => element.scrollTop)).toBe(0);
  const box = await issueBar(page).boundingBox();
  expect(box).not.toBeNull();
  expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport?.height ?? 0);
});

test("a tap on Advance moves the day", async ({ page }) => {
  await boot(page);
  const left = page.locator(".op-yearline .left");
  const before = await left.textContent();
  // One tap files the beats of the day; the clock readout moves as the walk
  // crosses into the next day, exactly as the keyboard loop does.
  for (let index = 0; index < 3; index++) await advance(page).tap();
  await expect.poll(async () => left.textContent()).not.toBe(before);
});

test("the primary phone targets are at least 44x44", async ({ page }) => {
  await openOrderedDecision(page);
  for (const target of [advance(page), issueBar(page).locator("button").first()]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("a touch hold issues a standing order despite finger drift", async ({ page }) => {
  await page.goto(`/?seed=${holdSeed()}`);
  await closeBriefing(page);

  // The intro beat has no orders; the second walk opens the standing order.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  const hold = page.locator("[data-hold-id]");
  await expect(hold).toBeVisible();
  expect(await issueBar(page).getAttribute("data-mode")).toBe("hold");

  const box = await hold.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

  // Real touch events through Chromium: press, drift 8px (inside the slop),
  // hold past 600ms, release. The order must commit.
  const client = await page.context().newCDPSession(page);
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 8, y: y + 4 }],
  });
  await page.waitForTimeout(750);
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  await expect(hold).toHaveCount(0);
});

/**
 * The structural slice: on a phone the desk is the page. Chrome folds, and
 * with a decision open the file dock keeps the majority of the viewport
 * rather than the sliver the fixed mast, field, pins, lines and wire left it.
 * 844x390 is the same phone turned landscape: the fold is keyed on the coarse
 * pointer and the short viewport there, not on width.
 */
for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`the desk keeps at least 55% of ${viewport.width}x${viewport.height} with a decision open`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openOrderedDecision(page);
    const box = await page.locator("#file").boundingBox();
    expect(box).not.toBeNull();
    expect((box?.height ?? 0) / viewport.height).toBeGreaterThanOrEqual(0.55);
    // The loop's own controls survive the fold: advance, the desk lines
    // (archive/log) and the issue bar are all still on the phone.
    await expect(advance(page)).toBeVisible();
    await expect(page.getByRole("button", { name: /^archive/i })).toBeVisible();
    await expect(issueBar(page)).toBeVisible();
    // And the bar is pinned inside the viewport, not under the keys row.
    const bar = await issueBar(page).boundingBox();
    expect(bar).not.toBeNull();
    expect(bar?.y ?? -1).toBeGreaterThanOrEqual(0);
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(viewport.height);
  });
}

test("the Archive desk line is reachable at 320 without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openOrderedDecision(page);
  const lines = page.locator(".q-lines");
  const overflow = await lines.evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const archive = page.getByRole("button", { name: /^archive/i });
  await expect(archive).toBeVisible();
  const box = await archive.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  // It is not merely on screen: a tap opens the archive.
  await archive.tap();
  const dialog = page.getByRole("dialog", { name: /SHD ARCHIVE/i });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close archive" }).tap();
});

test("a tap on a borough key selects the patch", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await boot(page);
  // At phone width the silhouette is a stamp: the borough keys are the map's
  // 44px controls, and a tap is a real scope selection.
  await page
    .getByRole("group", { name: "Borough scope" })
    .getByRole("button", { name: /^Brooklyn scope/ })
    .tap();
  await expect(page.locator(".q-pins-place")).toHaveText("Brooklyn");
});

test("the issue bar keeps one row: no ENTER hint on touch", async ({ page }) => {
  await openOrderedDecision(page);
  await expect(page.locator('[data-testid="issue-bar"] span.ml-auto')).toBeHidden();
  const box = await issueBar(page).boundingBox();
  expect(box).not.toBeNull();
  // 44px control plus the bar's padding; the wrapped hint used to push it to 79.
  expect(box?.height ?? 0).toBeLessThan(70);
});
