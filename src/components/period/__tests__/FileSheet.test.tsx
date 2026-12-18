import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";
import { FileSheet } from "@/components/period/FileSheet";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useWatch.getState().closeReturn();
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

it("reads as a readout: severity word, field rows, end mark", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  const { container } = render(<FileSheet />);
  expect(screen.getByText(/Information|Priority|Critical/)).toBeInTheDocument();
  expect(container.querySelectorAll(".op-sh-fields dt").length).toBeGreaterThan(0);
  expect(screen.getByText("END OF FILE")).toBeInTheDocument();
  // The end mark closes the file: it prints after the orders annex, not before.
  const end = container.querySelector(".op-sh-end");
  const annex = container.querySelector(".op-annex");
  expect(end).not.toBeNull();
  expect(annex?.nextElementSibling).toBe(end?.closest(".op-sh-class"));
});

it("the return page renders on the terminal ground too", () => {
  useWatch.getState().openReturn("return-none");
  const { container } = render(<FileSheet />);
  expect(container.querySelector(".op-sheet")).not.toBeNull();
  expect(container.ownerDocument.documentElement.outerHTML).not.toMatch(/op-paper/);
});
