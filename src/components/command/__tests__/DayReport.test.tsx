import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { DayReport } from "@/components/command/DayReport";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
  useSandbox.getState().setRailTab("dossier");
  useSandbox.setState({ held: false, autoAdvance: true, lastStep: null, lastCallout: null });
});

it("shows deltas after a step and clears them when dismissed", async () => {
  useSandbox.getState().stepPrimary();
  render(<DayReport />);
  expect(screen.getByText(/NEW CASES/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /dismiss/i }));
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
});

it("renders nothing before a step", () => {
  render(<DayReport />);
  expect(screen.queryByText(/NEW CASES/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /dismiss/i })).not.toBeInTheDocument();
});

it("words every sign, names the order and shows the next horizon", () => {
  useSandbox.getState().issueDirective("close-schools", { eventId: "e1", level: 2 });
  render(<DayReport />);
  const step = useSandbox.getState().lastStep;
  expect(step).not.toBeNull();
  expect(screen.getByText(`T+${step?.day}`)).toBeInTheDocument();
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
