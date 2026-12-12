import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DayReport } from "@/components/command/DayReport";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
  useSandbox.getState().setRailTab("dossier");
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

it("announces politely and words every sign", () => {
  useSandbox.getState().stepPrimary();
  render(<DayReport />);
  const step = useSandbox.getState().lastStep;
  expect(step).not.toBeNull();
  expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  expect(screen.getByText(`T+${step?.day}`)).toBeInTheDocument();
  expect(screen.getByText(/HOSPITAL/i)).toBeInTheDocument();
  expect(screen.getByText(/DEATHS/i)).toBeInTheDocument();
  expect(screen.getAllByText(/^(UP|DOWN|FLAT)$/).length).toBeGreaterThan(0);
  expect(screen.getByText(/TRANSMISSIONS?$/)).toBeInTheDocument();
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
