import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandBar } from "@/components/command/CommandBar";
import { CommandShell } from "@/components/command/CommandShell";
import { ConditionChip, ConditionInstrument } from "@/components/command/ConditionInstrument";
import { MapStage } from "@/components/command/MapStage";
import { EventHero } from "@/components/dashboard/EventDossier";
import type { ConditionState } from "@/lib/condition";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

function shell() {
  return (
    <CommandShell
      bar={<div />}
      forecast={<div />}
      dossier={<aside aria-label="Dossier" />}
      map={<main />}
      status={<aside aria-label="Status" />}
      operations={<div />}
      keys={<div />}
    />
  );
}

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

it("keeps the dossier present in the narrow layout", () => {
  render(shell());
  expect(screen.getByRole("complementary", { name: /dossier/i })).toBeInTheDocument();
});

it("selects a map pin with the keyboard", async () => {
  useSandbox.setState({ selectedPatch: null });
  render(<MapStage />);
  const pin = screen.getAllByRole("button", { name: /pin|marker|region/i })[0];
  expect(pin).toHaveAttribute("aria-label");
  // Region name + status + trend travel in the name, never colour alone.
  expect(pin.getAttribute("aria-label")).toMatch(/nominal|alert|critical/i);
  expect(pin.getAttribute("aria-label")).toMatch(/rising|steady|falling/i);
  pin.focus();
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().selectedPatch).not.toBeNull();
});

it("shows the same map detail on focus as on hover", () => {
  render(<MapStage />);
  const pin = screen.getAllByRole("button", { name: /pin/i })[0];
  fireEvent.focus(pin);
  expect(screen.getByText("Active")).toBeInTheDocument();
  fireEvent.blur(pin);
  expect(screen.queryByText("Active")).not.toBeInTheDocument();
});

it("honours reduced motion", () => {
  expect(window.matchMedia("(prefers-reduced-motion: reduce)")).toBeDefined();
  const css = readFileSync("src/index.css", "utf8");
  const guarded = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join("\n");
  for (const animation of [
    "hotspot-pulse",
    "travel-arc",
    "map-scanline",
    "reticle-ring",
    "kit-anim",
  ]) {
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
  const order = screen.getByRole("button", { name: /surge hospital beds/i });
  expect(order.className).toContain("whitespace-normal");
  expect(order.className).not.toContain("whitespace-nowrap");
});

it("keeps the hold shortcut target in the order card", () => {
  useSandbox.getState().start(PRESETS.canon);
  render(<EventHero event={{ ...ORDER_EVENT, actions: ["order-lockdown"] }} />);
  expect(document.querySelector('[data-hold-id="order-lockdown"]')).not.toBeNull();
});

it("announces the condition once per change", () => {
  const { rerender } = render(<ConditionInstrument condition={CALM} />);
  const live = screen.getByText("STABLE").closest("[aria-live]");
  expect(live).toHaveAttribute("aria-live", "polite");
  expect(live).toHaveAttribute("aria-atomic", "true");
  // A re-render with the same condition keeps one live region and one word.
  rerender(<ConditionInstrument condition={CALM} />);
  expect(screen.getAllByText("STABLE")).toHaveLength(1);
  // A change updates that same region in place instead of remounting it.
  rerender(<ConditionInstrument condition={STRAINED} />);
  expect(screen.getByText("STRAINED")).toBe(live);
});

it("keeps the bar condition readout visible while the map is focused", () => {
  render(<CommandBar mapFocused />);
  const chip = screen.getByTestId("condition-chip");
  // Precise: no display-hiding utility, while overflow-hidden is allowed.
  expect(chip.className).not.toContain("min-[600px]:hidden");
  expect(chip.className).not.toContain("board:hidden");
  expect(chip.querySelector("[aria-live='polite']")).not.toBeNull();
});

it("hides the bar condition chip at the board breakpoint while the status rail is mounted", () => {
  render(<ConditionChip condition={CALM} />);
  expect(screen.getByTestId("condition-chip").className).toContain("min-[600px]:hidden");
});

it("puts the three-column board at the 1008px board breakpoint", () => {
  // The breakpoint value only exists in the stylesheet; everything else is
  // asserted on what renders.
  const css = readFileSync("src/index.css", "utf8");
  expect(css).toMatch(/--breakpoint-board:\s*1008px/);
  render(shell());
  const main = document.querySelector("main#main");
  expect(main?.className).toContain("board:grid-cols-");
  // The board is the only shape that moves: the rest of the app keeps lg.
  expect(main?.className).not.toMatch(/\blg:/);
});

it("keeps the command bar out of the board breakpoint", () => {
  render(<CommandBar />);
  const bar = document.querySelector("header");
  expect(bar?.outerHTML ?? document.body.innerHTML).not.toMatch(/\bboard:/);
});
