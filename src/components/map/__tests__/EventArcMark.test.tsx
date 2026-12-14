import { render } from "@testing-library/react";
import { EventArcMark } from "@/components/map/EventArcMark";

it("draws one dashed arc from source to patch and the scan ring on the patch", () => {
  const { container } = render(<EventArcMark from={[10, 20]} to={[100, 80]} inverse={2} />);
  const path = container.querySelector("path.event-arc");
  expect(path).toHaveClass("stroke-primary");
  expect(path?.getAttribute("d")).toContain("M 10 20");
  expect(path?.getAttribute("d")).toContain("100 80");
  const ring = container.querySelector("circle.event-scan");
  expect(ring?.getAttribute("cx")).toBe("100");
  expect(ring?.getAttribute("r")).toBe("24");
});

it("keeps only the ring when the event sits on the origin patch", () => {
  const { container } = render(<EventArcMark from={[50, 50]} to={[50, 50]} inverse={1} />);
  expect(container.querySelector("path.event-arc")).not.toBeInTheDocument();
  expect(container.querySelector("circle.event-scan")).toBeInTheDocument();
});
