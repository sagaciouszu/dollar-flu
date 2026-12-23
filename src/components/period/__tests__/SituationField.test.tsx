import { render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { SituationField } from "@/components/period/SituationField";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("marks whether a file is open, so the board can demote the map", () => {
  const { container, rerender } = render(<SituationField />);
  expect(container.querySelector(".q-field")).toHaveAttribute("data-file", "closed");
  rerender(<SituationField fileOpen />);
  expect(container.querySelector(".q-field")).toHaveAttribute("data-file", "open");
});
