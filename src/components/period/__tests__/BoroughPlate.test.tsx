import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { BoroughPlate } from "@/components/period/BoroughPlate";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const record = (id: string, patch?: EventRecord["patch"]): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title: "T " + id,
  body: "",
  severity: "info",
  patch,
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("marks the boroughs that carry filed events", () => {
  const { getByLabelText, rerender } = render(
    <BoroughPlate pinCounts={new Map([["US-NY-NYC-MN", 2]])} />,
  );
  expect(getByLabelText("Manhattan, 2 pins")).toBeInTheDocument();
  rerender(<BoroughPlate />);
  expect(document.querySelectorAll(".q-pin-dot").length).toBe(0);
});

it("opens the newest event from the pin, by pointer and by Enter", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  const { getByRole } = render(<BoroughPlate pinKeys={new Map([["US-NY-NYC-MN", "triage"]])} />);
  const pin = getByRole("button", { name: /Manhattan, 1 pin, opens T triage/ });
  await userEvent.click(pin);
  expect(useSandbox.getState().dossierEvent).toBe("triage");
  // Opening the file takes the map to its patch - the pin is a file target,
  // not a patch selector.
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");

  useSandbox.setState({ dossierEvent: null });
  pin.focus();
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().dossierEvent).toBe("triage");
});

it("selects the patch from the borough path even when a pin sits on it", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  const { getByRole } = render(<BoroughPlate pinKeys={new Map([["US-NY-NYC-MN", "triage"]])} />);
  await userEvent.click(getByRole("button", { name: /Manhattan patch/ }));
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
  expect(useSandbox.getState().dossierEvent).toBeNull();
});

it("names every mark on the plate in the legend, and no more", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-BK")],
    selectedPatch: "US-NY-NYC-MN",
    dossierEvent: null,
  });
  const { container, getByRole } = render(
    <BoroughPlate
      pinCounts={new Map([["US-NY-NYC-BK", 1]])}
      pinKeys={new Map([["US-NY-NYC-BK", "triage"]])}
    />,
  );
  const legend = getByRole("button", { name: /LEGEND/ });
  expect(legend).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(legend);
  expect(legend).toHaveAttribute("aria-expanded", "true");
  const rows = [...container.querySelectorAll(".q-map-legend .q-legend-row")].map((row) =>
    row.getAttribute("data-mark"),
  );
  expect(rows).toEqual(["borough", "selected", "pin", "worst"]);
  for (const mark of rows) {
    const selector = mark === "selected" ? '[data-selected="true"]' : `[data-mark="${mark}"]`;
    expect(container.querySelector(`.q-map-svg ${selector}`)).not.toBeNull();
  }
});

it("selects the patch of a borough without a pin", async () => {
  useSandbox.setState({ dossierEvent: null, selectedPatch: "US-NY-NYC-BK" });
  const { getByRole } = render(<BoroughPlate />);
  await userEvent.click(getByRole("button", { name: /Manhattan patch/ }));
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
  expect(useSandbox.getState().dossierEvent).toBeNull();
});
