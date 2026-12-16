import { act, render, screen, within } from "@testing-library/react";
import { beforeEach } from "vitest";
import { CollapseBanner } from "@/components/command/CollapseBanner";
import { ConditionChip, ConditionInstrument } from "@/components/command/ConditionInstrument";
import { StatusChipRow } from "@/components/command/StatusChipRow";
import { StatusRail } from "@/components/command/StatusRail";
import { conditionOf } from "@/lib/condition";
import { useSandbox } from "@/store/sandbox";

const base = {
  hospitalLoad: 0.3,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal" as const,
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.3,
};
const stable = conditionOf(base);
const imminent = conditionOf({
  ...base,
  hospitalLoad: 1.2,
  loadYesterday: 1.1,
  deaths: 10,
  deathsYesterday: 8,
});
const collapsed = conditionOf({ ...base, hospitalLoad: 1.6 });

it("names the cause when collapse is imminent", () => {
  render(<CollapseBanner condition={imminent} />);
  expect(screen.getByRole("status")).toHaveTextContent(/HOSPITAL CAPACITY/);
});
it("stays silent while stable", () => {
  render(<CollapseBanner condition={stable} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
it("declares a collapse once it has happened", () => {
  render(<CollapseBanner condition={collapsed} />);
  expect(screen.getByRole("status")).toHaveTextContent(/COLLAPSED/);
});

describe("StatusChipRow", () => {
  it("carries the condition, four resources and one horizon readout between sm and the board", () => {
    render(<StatusChipRow />);
    const row = screen.getByTestId("status-chip-row");
    expect(row.className).toContain("status-chip-row");
    for (const label of [/BEDS/, /TRUST/, /STRAIN/, /CASH/]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    for (const concept of ["beds", "trust", "strain", "cash"]) {
      const glyph = row.querySelector(`[data-chip="${concept}"] [data-glyph="${concept}"]`);
      expect(glyph, concept).toHaveAttribute("aria-hidden", "true");
    }
    const horizon = screen.getByTestId("horizon");
    expect(horizon.querySelector('[data-glyph="horizon"]')).toHaveAttribute("aria-hidden", "true");
    expect(horizon).toHaveTextContent(/HORIZON/i);
    // The horizon instrument is the one next-horizon readout; no second NEXT chip.
    expect(screen.queryByText("NEXT")).not.toBeInTheDocument();
  });
});

describe("HorizonInstrument", () => {
  it("always shows the days left in the run", () => {
    render(<StatusRail />);
    expect(screen.getByTestId("horizon")).toHaveTextContent(/HORIZON/i);
    expect(screen.getByTestId("horizon")).toHaveTextContent(/365D/);
    expect(screen.getByTestId("horizon").querySelector('[data-glyph="horizon"]')).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });
});

describe("UtilitiesReadout", () => {
  it("shows one ladder row per system with a rung word, not colour alone", () => {
    render(<StatusRail />);
    const section = screen.getByRole("region", { name: "Utilities" });
    for (const label of ["POWER", "HEATING", "PLUMBING"]) {
      expect(within(section).getByText(label)).toBeInTheDocument();
    }
    expect(within(section).getAllByText(/NOMINAL|STRAINED|FAILING|DOWN/).length).toBe(3);
  });
});

describe("ConditionInstrument", () => {
  it("names the cause and the projected days to failure", () => {
    render(<ConditionInstrument condition={imminent} />);
    expect(screen.getByText(/CAUSE \/\/ HOSPITAL CAPACITY/)).toBeInTheDocument();
    expect(screen.getByText(/DAYS TO FAILURE 03/)).toBeInTheDocument();
  });
});

describe("StatusRail", () => {
  beforeEach(() => {
    const { config } = useSandbox.getState();
    useSandbox.setState({
      day: 0,
      config: { ...config, trustGovernment: 0.3, trustPublicHealth: 0.7, strain: 0 },
    });
  });

  it("marks the lower trust reservoir binding", () => {
    const { container } = render(<StatusRail />);
    expect(container.querySelector('[data-inst="trust"]')?.textContent).toMatch(/LOWEST RESERVOIR/);
    expect(container.querySelector('[data-inst="ph"]')?.textContent).not.toMatch(
      /LOWEST RESERVOIR/,
    );
  });

  it("keeps one numeric home for each trust reservoir", () => {
    render(<StatusRail />);
    // Government 30% and public health 70% appear once each, in the detail block.
    expect(screen.getAllByText("30%")).toHaveLength(1);
    expect(screen.getAllByText("70%")).toHaveLength(1);
  });

  it("leaves the bed-load trend to the capacity block", () => {
    const { container } = render(<StatusRail />);
    const load = container.querySelector('[data-inst="load"]');
    expect(load?.textContent).toMatch(/\d+%/);
    expect(load?.textContent).not.toMatch(/[▲▼]/);
  });

  it("leaves condition announcements to the day beat", () => {
    const { container } = render(<StatusRail />);
    expect(container.querySelectorAll("[aria-live]")).toHaveLength(0);
  });

  it("keeps the command-bar condition chip non-live", () => {
    render(<ConditionChip condition={stable} />);
    const chip = screen.getByTestId("condition-chip");
    expect(chip.querySelector("[aria-live]")).toBeNull();
  });

  it("grades the two run objectives from the live numbers", () => {
    render(<StatusRail />);
    const objectives = screen.getByRole("region", { name: "Run objectives" });
    expect(within(objectives).getByText("PUBLIC SAFETY")).toBeInTheDocument();
    expect(within(objectives).getByText("STOP THE SPREAD")).toBeInTheDocument();
    expect(objectives.textContent).toMatch(/HELD|PRESSED|FAILING/);
    expect(objectives.textContent).toMatch(/unrest/);
    expect(objectives.textContent).toMatch(/Rt/);
  });

  it("shows the condition and the instrument summary", () => {
    render(<StatusRail />);
    // Trust is banded, not projected: the start is strained, not imminent.
    expect(screen.getAllByText("STRAINED").length).toBeGreaterThan(0);
    expect(screen.getByText("Strain")).toBeInTheDocument();
    expect(screen.getByText("Cash")).toBeInTheDocument();
    expect(screen.getByText("Ward load")).toBeInTheDocument();
    expect(screen.getByText("Deaths")).toBeInTheDocument();
  });
});

describe("CollapseBanner live region", () => {
  it("remounts once per day so it announces at most once a day", () => {
    const { config } = useSandbox.getState();
    useSandbox.setState({
      day: 0,
      config: { ...config, trustGovernment: 0.3, trustPublicHealth: 0.7, strain: 95 },
    });
    const { rerender } = render(<CollapseBanner />);
    const first = screen.getByRole("status");
    rerender(<CollapseBanner />);
    expect(screen.getByRole("status")).toBe(first);
    act(() => useSandbox.setState({ day: 1 }));
    expect(screen.getByRole("status")).not.toBe(first);
  });
});

describe("StatusRail instruments", () => {
  it("keeps each track's written value beside its scale note", () => {
    const { container } = render(<StatusRail />);
    const cases = [
      { id: "rt", label: /Rt/, value: /\d\.\d\d/ },
      { id: "trust", label: /Government trust/, value: /\d+%/ },
      { id: "ph", label: /Public-health trust/, value: /\d+%/ },
      { id: "strain", label: /Strain/, value: /\d+/ },
      { id: "load", label: /Ward load/, value: /\d+%/ },
    ];
    for (const entry of cases) {
      const inst = container.querySelector(`[data-inst="${entry.id}"]`);
      expect(inst, entry.id).not.toBeNull();
      expect(inst).toHaveTextContent(entry.label);
      expect(inst).toHaveTextContent(entry.value);
      // The track is a picture of the readout, never its only carrier.
      expect(inst?.querySelector(".inst-track")).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("projects a selected order onto the same tracks as a dashed ghost", () => {
    const { config } = useSandbox.getState();
    useSandbox.setState({
      config: { ...config, strain: 0 },
      events: [
        {
          id: "ghost-event",
          day: 0,
          level: 2,
          patch: "US-NY-NYC-MN",
          title: "Ghost event",
          body: "Beds are full.",
          severity: "danger",
          actions: ["deploy-guard"],
        },
      ],
      dossierEvent: "ghost-event",
      selectedOrder: "deploy-guard",
    });
    const { container } = render(<StatusRail />);
    expect(container.querySelector('[data-ghost="rt"]')).not.toBeNull();
    expect(container.querySelector('[data-ghost="trust"]')).not.toBeNull();
    expect(container.querySelector('[data-ghost="strain"]')).not.toBeNull();
    useSandbox.getState().closeDossier();
  });
});
