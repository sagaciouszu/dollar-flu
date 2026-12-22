import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { CommandPalette } from "@/components/command/CommandPalette";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const record = (id: string, title: string): EventRecord => ({
  id,
  day: 0,
  level: 2,
  title,
  body: "",
  severity: "info",
});

beforeEach(() => {
  localStorage.removeItem("dollar-flu:archive-unlocked");
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    archiveOpen: false,
    archiveEntry: null,
    dossierEvent: null,
    events: [record("triage", "Triage note, Mount Sinai"), record("surge", "Surge the wards")],
  });
});

it("opens with Ctrl+K and runs the filtered entry on Enter", async () => {
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  const input = screen.getByRole("textbox", { name: "Command filter" });
  await userEvent.type(input, "surge");
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().dossierEvent).toBe("surge");
});

it("issues a measure from the palette and never bypasses the hold for a standing order", async () => {
  const decision: EventRecord = {
    ...record("now", "Traceback points at contaminated currency"),
    actions: ["surge-beds", "deploy-guard"],
  };
  useSandbox.setState({ events: [decision], dossierEvent: "now", selectedOrder: null });
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  await userEvent.type(
    screen.getByRole("textbox", { name: "Command filter" }),
    "stand up emergency beds",
  );
  await userEvent.keyboard("{Enter}");
  expect(
    useSandbox
      .getState()
      .resolutions.some((entry) => entry.kind === "order" && entry.directiveId === "surge-beds"),
  ).toBe(true);

  // The standing order is offered, but Enter only selects it: the hold ritual
  // stays the one way to commit an irreversible order.
  useSandbox.setState({
    events: [decision],
    dossierEvent: "now",
    selectedOrder: null,
    resolutions: [],
  });
  await userEvent.keyboard("{Control>}k{/Control}");
  await userEvent.type(
    screen.getByRole("textbox", { name: "Command filter" }),
    "put the joint task force on the streets",
  );
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().selectedOrder).toBe("deploy-guard");
  expect(
    useSandbox
      .getState()
      .resolutions.some((entry) => entry.kind === "order" && entry.directiveId === "deploy-guard"),
  ).toBe(false);
});

it("never lists an order for a world-level file", async () => {
  const worldFile: EventRecord = {
    ...record("now", "A world read"),
    level: 0,
    actions: ["surge-beds"],
  };
  useSandbox.setState({ events: [worldFile], dossierEvent: "now", selectedOrder: null });
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  await userEvent.type(
    screen.getByRole("textbox", { name: "Command filter" }),
    "stand up emergency beds",
  );
  expect(screen.queryByText(/stand up emergency beds/i)).not.toBeInTheDocument();
});

it("never lists an order once the response window has closed", async () => {
  const lateFile: EventRecord = {
    ...record("now", "A late file"),
    day: 0,
    deadlineDays: 1,
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [lateFile],
    dossierEvent: "now",
    selectedOrder: null,
    day: 5,
  });
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  await userEvent.type(
    screen.getByRole("textbox", { name: "Command filter" }),
    "stand up emergency beds",
  );
  expect(screen.queryByText(/stand up emergency beds/i)).not.toBeInTheDocument();
});

it("lists presets and never lists a sealed archive entry", async () => {
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  expect(screen.getByText("PRESETS")).toBeInTheDocument();
  expect(screen.queryByText("Cluster pattern confirmed")).not.toBeInTheDocument();
});
