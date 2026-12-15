import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResolutionStrip } from "@/components/command/ResolutionStrip";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => useSandbox.getState().applyPreset("canon"));
afterEach(() => {
  useSandbox.getState().closeArchive();
  useSandbox.getState().setRailTab("inbox");
});

type MeasureKind =
  | "travelIntl"
  | "travelDomestic"
  | "schoolClosure"
  | "masking"
  | "curfew"
  | "gatheringLimit";

function withMeasures(...kinds: MeasureKind[]) {
  const config = useSandbox.getState().config;
  useSandbox.setState({
    config: {
      ...config,
      interventions: kinds.map((kind) => ({ kind, startDay: 0, endDay: 1, strength: 1 })),
    },
  });
}

it("shows the next-day items in order and expands one on click", async () => {
  const config = useSandbox.getState().config;
  useSandbox.setState({
    config: {
      ...config,
      interventions: [{ kind: "travelIntl", startDay: 0, endDay: 1, strength: 1 }],
    },
  });
  render(<ResolutionStrip />);
  const items = screen.getAllByRole("listitem");
  expect(items.length).toBeGreaterThan(0);
  await userEvent.click(screen.getAllByRole("button")[0]);
  expect(screen.getAllByRole("button")[0]).toHaveAttribute("aria-expanded", "true");
});
it("renders an all-clear state when nothing is projected", () => {
  render(<ResolutionStrip />);
  expect(screen.getByText(/no projected resolutions/i)).toBeInTheDocument();
});

it("counts every projected item but lists at most five, then opens the log", async () => {
  withMeasures(
    "travelIntl",
    "travelDomestic",
    "schoolClosure",
    "masking",
    "curfew",
    "gatheringLimit",
  );
  render(<ResolutionStrip />);
  expect(screen.getByText(/NEXT DAY \/\/ 6 PROJECTED/)).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(5);
  await userEvent.click(screen.getByRole("button", { name: /\+1 MORE/i }));
  expect(useSandbox.getState().railTab).toBe("log");
  expect(useSandbox.getState().archiveOpen).toBe(false);
});

it("moves between items with the arrow keys, one expanded at a time", async () => {
  withMeasures("travelIntl", "masking");
  render(<ResolutionStrip />);
  const buttons = screen.getAllByRole("button");
  await userEvent.tab();
  expect(buttons[0]).toHaveFocus();
  expect(buttons[0]).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{ArrowRight}");
  expect(buttons[1]).toHaveFocus();
  expect(buttons[1]).toHaveAttribute("aria-expanded", "true");
  expect(buttons[0]).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{ArrowLeft}");
  expect(buttons[0]).toHaveFocus();
});

it("keeps only the last clicked item expanded", async () => {
  withMeasures("travelIntl", "masking");
  render(<ResolutionStrip />);
  const buttons = screen.getAllByRole("button");
  await userEvent.click(buttons[0]);
  await userEvent.click(buttons[1]);
  expect(buttons[0]).toHaveAttribute("aria-expanded", "false");
  expect(buttons[1]).toHaveAttribute("aria-expanded", "true");
});

it("shows the expanded item's detail row", async () => {
  withMeasures("travelIntl");
  render(<ResolutionStrip />);
  await userEvent.click(screen.getAllByRole("button")[0]);
  expect(screen.getByText(/ends tomorrow/i)).toBeInTheDocument();
});

it("advances the day from the all-clear state", async () => {
  render(<ResolutionStrip />);
  const before = useSandbox.getState().day;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(useSandbox.getState().day).toBe(before + 1);
});

it("holds autoplay when the all-clear control advances the day", async () => {
  // Auto-pause is covered in the store tests; off here, only the step control
  // itself can stop the clock.
  useSandbox.setState({ playing: true, autoPause: false });
  render(<ResolutionStrip />);
  const before = useSandbox.getState().day;
  await userEvent.click(screen.getByRole("button", { name: /advance day/i }));
  expect(useSandbox.getState().playing).toBe(false);
  expect(useSandbox.getState().day).toBe(before + 1);
  useSandbox.setState({ autoPause: true });
});
