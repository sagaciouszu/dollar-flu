import { render, screen, within } from "@testing-library/react";
import { beforeEach } from "vitest";
import { ResolutionCenter } from "@/components/dashboard/ResolutionCenter";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    config: {
      ...useSandbox.getState().config,
      interventions: [
        { kind: "guardDeployment", startDay: 0, strength: 1 },
        { kind: "masking", startDay: 0, strength: 0.7 },
      ],
    },
  });
});

it("offers Revoke only where lifting is possible", () => {
  render(<ResolutionCenter />);
  const guardRow = screen.getByText("Guard deployment").parentElement as HTMLElement;
  expect(within(guardRow).queryByRole("button", { name: /revoke/i })).toBeNull();
  expect(within(guardRow).getByText(/permanent/i)).toBeInTheDocument();
  const maskRow = screen.getByText(/masking/i).parentElement as HTMLElement;
  expect(within(maskRow).getByRole("button", { name: /revoke/i })).toBeInTheDocument();
});
