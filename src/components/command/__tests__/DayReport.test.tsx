import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { DayReport } from "@/components/command/DayReport";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
  useSandbox.getState().setRailTab("inbox");
  useSandbox.setState({ held: false, autoAdvance: true, lastStep: null, lastCallout: null });
});

it("shows deltas after a step and clears them when dismissed", async () => {
  useSandbox.getState().stepPrimary();
  render(<DayReport />);
  expect(screen.getByText(/ACTIVE \(NET\)/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /dismiss/i }));
  expect(screen.queryByText(/ACTIVE \(NET\)/i)).not.toBeInTheDocument();
});

it("renders nothing before a step", () => {
  render(<DayReport />);
  expect(screen.queryByText(/ACTIVE \(NET\)/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /dismiss/i })).not.toBeInTheDocument();
});

it("labels the active headline as a net change and renders a negative honestly", () => {
  useSandbox.setState({
    lastStep: {
      day: 3,
      hour: 9,
      active: 5000,
      activeDelta: -1234,
      hospitalized: 10,
      hospitalizedDelta: 0,
      deaths: 2,
      deathsDelta: 1,
      newEvents: 0,
    },
  });
  const { container } = render(<DayReport />);
  expect(screen.getByText(/ACTIVE \(NET\)/i)).toBeInTheDocument();
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
  expect(screen.getByText(/DOWN/)).toBeInTheDocument();
  expect(screen.getByText(/-1\.2K/)).toBeInTheDocument();
  for (const concept of ["activeCases", "beds", "deaths"]) {
    const glyph = container.querySelector(`[data-glyph="${concept}"]`);
    expect(glyph, concept).toHaveAttribute("aria-hidden", "true");
  }
  expect(screen.getByText("HOSPITALIZED")).toBeInTheDocument();
  expect(screen.getByText("DEATHS")).toBeInTheDocument();
  expect(screen.getByText("+1")).toBeInTheDocument();
  const drawn = [...container.querySelectorAll("[data-glyph]")].map((node) =>
    node.getAttribute("data-glyph"),
  );
  expect(new Set(drawn).size).toBe(drawn.length);
});

it("words every sign, names the order and shows the next horizon", () => {
  useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  render(<DayReport />);
  const step = useSandbox.getState().lastStep;
  expect(step).not.toBeNull();
  expect(screen.getByText(new RegExp(`D${step?.day} \\d{2}:\\d{2}`))).toBeInTheDocument();
  expect(screen.getByText("ORDER")).toBeInTheDocument();
  expect(screen.getByText("Close schools and universities")).toBeInTheDocument();
  expect(screen.getAllByText(/^(UP|DOWN|FLAT)$/).length).toBeGreaterThan(0);
  expect(screen.getByText(/TRANSMISSIONS?$/)).toBeInTheDocument();
  // The horizon readout lives in the status surface, not the day report.
  expect(screen.queryByText("NEXT")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /dismiss/i })).toBeInTheDocument();
});

it("opens the inbox from the pending count", async () => {
  useSandbox.getState().stepPrimary();
  const day = useSandbox.getState().day;
  useSandbox.setState((state) => ({
    threads: {
      ...state.threads,
      scheduled: [
        {
          id: "follow-up-1",
          dueDay: day + 2,
          flagId: "flag",
          title: "Follow-up",
          body: "Body",
          severity: "info",
          level: 2,
        },
        {
          id: "follow-up-2",
          dueDay: day + 5,
          flagId: "flag",
          title: "Follow-up",
          body: "Body",
          severity: "info",
          level: 2,
        },
      ],
    },
  }));
  render(<DayReport />);
  await userEvent.click(screen.getByRole("button", { name: /pending 2/i }));
  expect(useSandbox.getState().railTab).toBe("inbox");
});
