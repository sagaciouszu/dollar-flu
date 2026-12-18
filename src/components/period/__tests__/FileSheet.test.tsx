import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";
import { FileSheet } from "@/components/period/FileSheet";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("offers no 'set the map' link: the map rail is the control", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  render(<FileSheet />);
  expect(screen.queryByRole("button", { name: /set the map/i })).not.toBeInTheDocument();
});

it("prints on the terminal ground, not on paper", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  const { container } = render(<FileSheet />);
  expect(container.querySelector(".op-sheet")).not.toBeNull();
  expect(container.querySelector(".op-paper-scope")).toBeNull();
  expect(container.ownerDocument.documentElement.outerHTML).not.toMatch(/op-paper/);
});
