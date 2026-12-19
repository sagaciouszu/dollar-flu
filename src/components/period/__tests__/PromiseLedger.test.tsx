import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { PromiseLedger } from "@/components/period/PromiseLedger";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const decision: EventRecord = {
  id: "now",
  day: 3,
  level: 2,
  title: "Traceback points at contaminated currency",
  body: "",
  severity: "warning",
  actions: ["isolate-cases", "mask-up"],
};

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [decision],
    dossierEvent: "now",
    selectedOrder: null,
    threads: EMPTY_THREADS,
    day: 3,
    resolutions: [],
  });
});

it("keeps hypothetical promises out of the owed list until an order is selected", () => {
  const { container } = render(<PromiseLedger />);
  expect(screen.getByRole("heading", { name: /what the desk owes/i })).toBeInTheDocument();
  // Nothing is selected, so nothing is previewed - not even the first option.
  expect(container.querySelector('[data-state="would"]')).toBeNull();
  expect(container.querySelector('[data-state="risk"]')).toBeNull();
  expect(screen.queryByTestId("promise-preview")).toBeNull();
});

it("previews the selected order's follow-ups, never the first option's", () => {
  useSandbox.setState({ selectedOrder: "mask-up" });
  render(<PromiseLedger />);
  const preview = screen.getByTestId("promise-preview");
  expect(within(preview).getByText(/mask adherence check/i)).toBeInTheDocument();
  // The other order's follow-ups may appear as risk, never as what will be signed.
  const would = [...preview.querySelectorAll('[data-state="would"]')].map(
    (row) => row.textContent ?? "",
  );
  expect(would.join(" ")).not.toMatch(/isolation is outrunning/i);
});
