import { render } from "@testing-library/react";
import { HotspotGlyph } from "../markers";

it("draws the pressure arc and the growing triangle", () => {
  const { container } = render(
    <svg>
      <title>hotspot glyph</title>
      <HotspotGlyph active={100} pressure={1.2} growing />
    </svg>,
  );
  const arcs = [...container.querySelectorAll("circle")].filter((circle) =>
    circle.getAttribute("stroke-dasharray"),
  );
  expect(arcs.length).toBe(1);
  expect(container.querySelectorAll("path").length).toBeGreaterThan(0);
});

it("shows the value label only when asked", () => {
  const { queryByText, rerender } = render(
    <svg>
      <title>hotspot glyph</title>
      <HotspotGlyph active={100} pressure={0.5} growing={false} />
    </svg>,
  );
  expect(queryByText("100")).toBeNull();
  rerender(
    <svg>
      <title>hotspot glyph</title>
      <HotspotGlyph active={100} pressure={0.5} growing={false} label="100" />
    </svg>,
  );
  expect(queryByText("100")).toBeTruthy();
});

it("grows the core with active cases", () => {
  const coreOf = (container: HTMLElement) => {
    const circles = [...container.querySelectorAll("circle")];
    return Number(circles[circles.length - 1]?.getAttribute("r"));
  };
  const small = render(
    <svg>
      <title>small</title>
      <HotspotGlyph active={1} pressure={0.2} growing={false} />
    </svg>,
  );
  const big = render(
    <svg>
      <title>big</title>
      <HotspotGlyph active={10_000} pressure={0.2} growing={false} />
    </svg>,
  );
  expect(coreOf(big.container)).toBeGreaterThan(coreOf(small.container) + 6);
});
