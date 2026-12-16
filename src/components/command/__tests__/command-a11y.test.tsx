import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { ConditionChip, ConditionInstrument } from "@/components/command/ConditionInstrument";
import { EventHero } from "@/components/dashboard/EventDossier";
import type { ConditionState } from "@/lib/condition";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const CALM: ConditionState = {
  id: "stable",
  label: "STABLE",
  glyph: "●",
  tone: "default",
  cause: null,
  daysToFailure: null,
};

const STRAINED: ConditionState = {
  id: "strained",
  label: "STRAINED",
  glyph: "▲",
  tone: "warning",
  cause: "HOSPITAL CAPACITY",
  daysToFailure: null,
};

// jsdom has no matchMedia; the reduced-motion contract is read from the CSS.
beforeAll(() => {
  if (typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
});

it("honours reduced motion", () => {
  expect(window.matchMedia("(prefers-reduced-motion: reduce)")).toBeDefined();
  const css = readFileSync("src/index.css", "utf8");
  const guarded = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join("\n");
  for (const animation of ["map-scanline", "kit-anim"]) {
    expect(guarded).toContain(animation);
  }
});

it("uses no transition-all in the command layer", () => {
  const dir = "src/components/command";
  const offenders = readdirSync(dir)
    .filter((file) => file.endsWith(".tsx"))
    .filter((file) => readFileSync(join(dir, file), "utf8").includes("transition-all"));
  expect(offenders).toEqual([]);
});

const ORDER_EVENT: EventRecord = {
  id: "order-card-event",
  day: 1,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "Beds are full.",
  severity: "danger",
  actions: ["surge-beds"],
};

it("wraps the order card instead of scrolling sideways", () => {
  useSandbox.getState().start(PRESETS.canon);
  render(<EventHero event={ORDER_EVENT} />);
  const card = screen.getByTestId("order-card");
  expect(card.className).toContain("min-w-0");
  const order = card.querySelector('[data-order-id="surge-beds"]');
  expect(order?.className).toContain("whitespace-normal");
  expect(order?.className).not.toContain("whitespace-nowrap");
});

it("keeps the hold shortcut target in the order card", () => {
  useSandbox.getState().start(PRESETS.canon);
  render(<EventHero event={{ ...ORDER_EVENT, actions: ["order-lockdown"] }} />);
  expect(document.querySelector('[data-hold-id="order-lockdown"]')).not.toBeNull();
});

it("keeps the rail condition readout out of the live regions", () => {
  const { rerender } = render(<ConditionInstrument condition={CALM} />);
  const word = screen.getByText("STABLE");
  expect(word.closest("[aria-live]")).toBeNull();
  // A re-render with the same condition keeps one word.
  rerender(<ConditionInstrument condition={CALM} />);
  expect(screen.getAllByText("STABLE")).toHaveLength(1);
  // A change updates that same node in place instead of remounting it.
  rerender(<ConditionInstrument condition={STRAINED} />);
  expect(screen.getByText("STRAINED")).toBe(word);
});

it("hides the bar condition chip at the board breakpoint while the status rail is mounted", () => {
  render(<ConditionChip condition={CALM} />);
  expect(screen.getByTestId("condition-chip").className).toContain("min-[600px]:hidden");
});
