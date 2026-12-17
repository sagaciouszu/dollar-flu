import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, vi } from "vitest";
import { PinStrip } from "@/components/period/PinStrip";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

let reduced = false;
vi.mock("@/lib/use-reduced-motion", () => ({ useReducedMotion: () => reduced }));

const record = (id: string, patch?: EventRecord["patch"]): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title: `T ${id}`,
  body: "",
  severity: "info",
  patch,
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("lists a pin per filed event and opens its file on click", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  render(<PinStrip />);
  // The meta reads in the app's words, not the raw token.
  expect(screen.getByRole("button", { name: /T triage.*Information/i })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /T triage/i }));
  expect(useSandbox.getState().dossierEvent).toBe("triage");
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
});

it("says so when nothing has filed yet", () => {
  useSandbox.setState({ events: [] });
  render(<PinStrip />);
  expect(screen.getByText(/no filed events/i)).toBeInTheDocument();
});

it("flickers once on the newest pin and not at all with reduced motion", async () => {
  reduced = false;
  useSandbox.setState({ events: [record("a", "US-NY-NYC-MN")] });
  const { rerender } = render(<PinStrip />);
  // jsdom has no scrollIntoView; stub it to prove the fresh pin is brought into view.
  const scrollSpy = vi.fn();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    value: scrollSpy,
    configurable: true,
  });
  useSandbox.setState({ events: [record("a", "US-NY-NYC-MN"), record("b", "US-NY-NYC-BK")] });
  rerender(<PinStrip />);
  expect(await screen.findByRole("button", { name: /T b/i })).toHaveAttribute("data-fresh", "true");
  expect(scrollSpy).toHaveBeenCalled();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");

  reduced = true;
  useSandbox.setState({
    events: [record("a", "US-NY-NYC-MN"), record("b", "US-NY-NYC-BK"), record("c", "US-NY-NYC-QN")],
  });
  rerender(<PinStrip />);
  expect(await screen.findByRole("button", { name: /T c/i })).not.toHaveAttribute("data-fresh");
});
