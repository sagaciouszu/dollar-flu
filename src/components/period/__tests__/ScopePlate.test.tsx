import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { ScopePlate } from "@/components/period/ScopePlate";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("draws the scope it reads: world, US, then the boroughs", () => {
  useSandbox.setState({ level: 0 });
  const { rerender, container } = render(<ScopePlate />);
  expect(screen.getByText(/^WORLD/)).toBeInTheDocument();
  expect(container.querySelectorAll("path").length).toBeGreaterThan(100);

  useSandbox.setState({ level: 1 });
  rerender(<ScopePlate />);
  expect(screen.getByText(/^UNITED STATES/)).toBeInTheDocument();
  expect(container.querySelectorAll("path").length).toBeGreaterThan(40);

  useSandbox.setState({ level: 2 });
  rerender(<ScopePlate />);
  expect(screen.getByRole("group", { name: "Borough scope" })).toBeInTheDocument();
});
