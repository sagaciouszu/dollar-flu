import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InfoTip } from "@/components/ui-hints/InfoTip";

const renderTip = () =>
  render(
    <TooltipProvider>
      <InfoTip
        hint="The cost of restrictions on the street."
        detail={{
          term: "restrictions",
          hint: "Enforcement orders add strain; lifting them eases it.",
        }}
      >
        Strain
      </InfoTip>
    </TooltipProvider>,
  );

it("adds the second explanation to the first tooltip", async () => {
  renderTip();
  await userEvent.hover(screen.getByRole("button", { name: /strain/i }));
  // The detail is plain text inside the first tooltip, not a second trigger:
  // focus cannot reach a tooltip inside a tooltip.
  expect(await screen.findByText(/enforcement orders add strain/i)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /restrictions/i })).not.toBeInTheDocument();
});

it("keeps the second explanation in the reading order", async () => {
  renderTip();
  await userEvent.hover(screen.getByRole("button", { name: /strain/i }));
  const detail = await screen.findByText(/enforcement orders add strain/i);
  expect(detail.className).not.toContain("sr-only");
});

it("shows the plain hint when there is no detail", async () => {
  render(
    <TooltipProvider>
      <InfoTip hint="How full the hospitals are.">Beds</InfoTip>
    </TooltipProvider>,
  );
  await userEvent.hover(screen.getByRole("button", { name: /beds/i }));
  expect(await screen.findByText(/how full the hospitals are/i)).toBeInTheDocument();
});
