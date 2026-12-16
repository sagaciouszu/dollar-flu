import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import App from "@/App";
import { READOUT_ORDER, READOUT_TIER, scanPosition } from "@/lib/readout-order";
import { BRIEFING_SEEN_KEY } from "@/lib/settings";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const decision: EventRecord = {
  id: "hierarchy-decision",
  day: 1,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "Beds are full. The next ward closes in hours unless you move.",
  severity: "danger",
  actions: ["surge-beds"],
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  useSandbox.getState().closeBriefing();
  useSandbox.getState().closeDossier();
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [decision],
    dossierEvent: decision.id,
    focusedEvent: decision.id,
    day: 1,
    playing: false,
  });
});

it("fixes one scan order whose text weight never rises as the eye moves on", () => {
  expect(READOUT_ORDER).toEqual(["condition", "file", "orders", "tape", "scope", "status"]);
  const tiers = READOUT_ORDER.map((stop) => READOUT_TIER[stop]);
  expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
  expect(scanPosition("condition")).toBe(1);
  expect(scanPosition("status")).toBe(READOUT_ORDER.length);
});

it("puts every scan stop on the board", () => {
  render(<App />);
  const stops = [...document.querySelectorAll("[data-readout]")].map((element) =>
    element.getAttribute("data-readout"),
  );
  expect(new Set(stops)).toEqual(new Set(READOUT_ORDER));
});

it("leads with the open file, then its orders, with the condition next", () => {
  const { container } = render(<App />);
  const file = container.querySelector('[data-readout="file"]');
  const title = file?.querySelector(".hud-title");
  expect(title?.textContent).toContain("ER overwhelmed");
  expect(title?.className).toContain("text-xl");
  const orders = container.querySelector('[data-readout="orders"]');
  expect(orders).toBeTruthy();
  expect(orders?.querySelector(".hud-primary")).toBeNull();
  const condition = container.querySelector('[data-readout="condition"]');
  expect(condition?.querySelector(".hud-primary")).toBeTruthy();
});

it("keeps the tape, the scope and the status detail below the file", () => {
  const { container } = render(<App />);
  for (const stop of ["tape", "scope"] as const) {
    const region = container.querySelector(`[data-readout="${stop}"]`);
    expect(region).toBeTruthy();
    expect(region?.querySelector(".hud-primary")).toBeNull();
  }
  const status = container.querySelector('[data-readout="status"]');
  expect(status?.querySelector(".instrument-grid .hud-primary")).toBeNull();
});

it("drops scale notes and repeated stamps rather than restyling them", () => {
  const { container } = render(<App />);
  const text = container.textContent ?? "";
  expect(text).not.toMatch(/Tape start/);
  expect(text).not.toMatch(/Stakes/);
  // Scale notes survive only for assistive tech, never as visible meta lines.
  const notes = [...container.querySelectorAll("span")].filter((element) =>
    /BANDS 40|SCALE 0-5/.test(element.textContent ?? ""),
  );
  expect(notes.length).toBeGreaterThan(0);
  for (const note of notes) expect(note.closest(".sr-only")).not.toBeNull();
});
