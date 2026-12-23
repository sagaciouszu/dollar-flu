import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { EpidemicCurve } from "@/components/dashboard/EpidemicCurve";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("draws the run as an SHD instrument: frame, capacity rule and event pin", () => {
  useSandbox.setState({
    events: [{ id: "pin", day: 1, level: 2, title: "Pin me", body: "", severity: "warning" }],
  });
  useSandbox.getState().advanceDays(2);
  const { container } = render(<EpidemicCurve />);
  expect(screen.getByTestId("shd-chart")).toBeInTheDocument();
  expect(container.querySelector(".shd-chart-frame")).not.toBeNull();
  expect(container.querySelector("[data-chart-capacity]")).not.toBeNull();
  expect(container.querySelectorAll("[data-series]").length).toBe(3);
  expect(container.querySelector("[data-chart-event]")).not.toBeNull();
});

it("hides a series from its legend chip", async () => {
  useSandbox.getState().advanceDays(1);
  const { container } = render(<EpidemicCurve />);
  await userEvent.click(screen.getByRole("button", { name: /active/i }));
  expect(container.querySelector('[data-series="active"]')).toBeNull();
});
