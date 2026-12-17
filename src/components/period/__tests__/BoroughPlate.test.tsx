import { render } from "@testing-library/react";
import { BoroughPlate } from "@/components/period/BoroughPlate";

it("marks the boroughs that carry filed events", () => {
  const { getByLabelText, rerender } = render(
    <BoroughPlate pinCounts={new Map([["US-NY-NYC-MN", 2]])} />,
  );
  expect(getByLabelText("Manhattan, 2 pins")).toBeInTheDocument();
  rerender(<BoroughPlate />);
  expect(document.querySelectorAll(".q-pin-dot").length).toBe(0);
});
