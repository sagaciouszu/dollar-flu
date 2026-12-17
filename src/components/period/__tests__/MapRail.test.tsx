import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { MapRail } from "@/components/period/MapRail";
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

it("lists a pin per filed event and opens its file on click", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  render(<MapRail />);
  await userEvent.click(screen.getByRole("button", { name: /T triage/i }));
  expect(useSandbox.getState().dossierEvent).toBe("triage");
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
});

it("says so when nothing has filed yet", () => {
  useSandbox.setState({ events: [] });
  render(<MapRail />);
  expect(screen.getByText(/no filed events/i)).toBeInTheDocument();
});
