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

it("nests a second explanation inside the first", async () => {
  renderTip();
  await userEvent.hover(screen.getByRole("button", { name: /strain/i }));
  // jsdom has no pointer position, so the hover chain from the outer tip into
  // the nested trigger is verified in a browser. Here: the second layer is
  // rendered inside the first, with its own accessible name.
  expect(await screen.findByRole("button", { name: /restrictions/i })).toBeInTheDocument();
});

it("exposes the nested explanation to assistive tech", async () => {
  renderTip();
  await userEvent.hover(screen.getByRole("button", { name: /strain/i }));
  // The nested trigger is a pointer affordance; the text itself must be
  // announced to a keyboard or screen-reader user who cannot reach it.
  expect(
    await screen.findByText(/enforcement orders add strain/i, { selector: ".sr-only" }),
  ).toBeInTheDocument();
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
