import { act, render, screen } from "@testing-library/react";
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
    expect(screen.getByTestId("horizon")).toHaveTextContent(/720D/);
    expect(screen.getByTestId("horizon").querySelector('[data-glyph="horizon"]')).toHaveAttribute(
      "aria-hidden",
      "true",
    );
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
    render(<StatusRail />);
    expect(screen.getByText(/government.*lowest/i)).toBeInTheDocument();
    expect(screen.queryByText(/public.health.*lowest/i)).not.toBeInTheDocument();
  });

  it("keeps one numeric home for each trust reservoir", () => {
    render(<StatusRail />);
    // Government 30% and public health 70% appear once each, in the detail block.
    expect(screen.getAllByText("30%")).toHaveLength(1);
    expect(screen.getAllByText("70%")).toHaveLength(1);
  });

  it("leaves the bed-load trend to the capacity block", () => {
    const { container } = render(<StatusRail />);
    const beds = container.querySelector('[data-resource="beds"]');
    expect(beds?.textContent).not.toMatch(/[▲▼·]/);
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

  it("shows the condition and the resource summary", () => {
    render(<StatusRail />);
    // Trust is banded, not projected: the start is strained, not imminent.
    expect(screen.getByText("STRAINED")).toBeInTheDocument();
    expect(screen.getByText(/hospital capacity/i)).toBeInTheDocument();
    expect(screen.getByText("Strain")).toBeInTheDocument();
    expect(screen.getByText("Cash")).toBeInTheDocument();
    expect(screen.getByText(/NOMINAL/)).toBeInTheDocument();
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

describe("StatusRail resource glyphs", () => {
  it("keeps each readout's word and value beside its glyph", () => {
    const { container } = render(<StatusRail />);
    const cases = [
      { resource: "beds", concept: "beds", text: /Beds/, value: /\d+%/ },
      {
        resource: "strain",
        concept: "strain",
        text: /Strain/,
        value: /\d+ (NOMINAL|STRAINED|CRITICAL|UNRAVELLING)/,
      },
      { resource: "cash", concept: "cash", text: /Cash/, value: /(NORMAL|HOARDING|BANK RUN)/ },
      {
        resource: "civil order",
        concept: "unrest",
        text: /Civil order/,
        value: /(Calm|Watch|Protest|Riot)/,
      },
    ];
    for (const entry of cases) {
      const cell = container.querySelector(`[data-resource="${entry.resource}"]`);
      expect(cell, entry.resource).not.toBeNull();
      const glyph = cell?.querySelector(`[data-glyph="${entry.concept}"]`);
      expect(glyph, entry.concept).toHaveAttribute("aria-hidden", "true");
      expect(cell).toHaveTextContent(entry.text);
      expect(cell).toHaveTextContent(entry.value);
    }
    const trust = container.querySelector('[data-glyph="trust"]');
    expect(trust).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText(/Public trust/)).toBeInTheDocument();
    expect(screen.getAllByText(/%/).length).toBeGreaterThan(0);
  });

  it("never draws the same concept twice in one rail", () => {
    const { container } = render(<StatusRail />);
    const drawn = [...container.querySelectorAll("[data-glyph]")].map((node) =>
      node.getAttribute("data-glyph"),
    );
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});
