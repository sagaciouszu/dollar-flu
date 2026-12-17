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

it("lists presets and never lists a sealed archive entry", async () => {
  render(<CommandPalette />);
  await userEvent.keyboard("{Control>}k{/Control}");
  expect(screen.getByText("PRESETS")).toBeInTheDocument();
  expect(screen.queryByText("Cluster pattern confirmed")).not.toBeInTheDocument();
});
