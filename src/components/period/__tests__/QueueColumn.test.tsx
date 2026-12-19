import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { QueueColumn } from "@/components/period/QueueColumn";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId, EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const file = (id: string, title: string, actions?: DirectiveId[]): EventRecord => ({
  id,
  day: 1,
  level: 2,
  title,
  body: "",
  severity: actions ? "warning" : "info",
  ...(actions ? { actions } : {}),
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [file("a", "Triage note"), file("b", "Surge the wards", ["surge-beds"])],
    resolutions: [],
    openedEvents: new Set(),
    day: 2,
    dossierEvent: null,
    level: 2,
  });
});

it("filters the queue to the files that carry orders", async () => {
  render(<QueueColumn />);
  expect(screen.getByText("Triage note")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /orders/i }));
  expect(screen.getByText("Surge the wards")).toBeInTheDocument();
  expect(screen.queryByText("Triage note")).toBeNull();
});
