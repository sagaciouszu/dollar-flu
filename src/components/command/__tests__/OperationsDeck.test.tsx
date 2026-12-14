import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { OperationsDeck } from "@/components/command/OperationsDeck";
import { useSandbox } from "@/store/sandbox";

it("shows order shortcuts as hints, not a second set of controls", () => {
  useSandbox.setState({
    dossierEvent: "e1",
    day: 1,
    events: [
      {
        id: "e1",
        day: 1,
        level: 2,
        title: "ER overwhelmed",
        body: "Beds are full.",
        severity: "warning",
        actions: ["close-schools"],
      },
    ],
  });
  render(<OperationsDeck />);
  // The order card owns the controls; the deck only names the keys.
  expect(document.querySelector("[data-hold-id]")).toBeNull();
  expect(screen.queryByRole("button", { name: /close schools/i })).toBeNull();
  expect(screen.getByText(/close schools/i)).toBeInTheDocument();
});
