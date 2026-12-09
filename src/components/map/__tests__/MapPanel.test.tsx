import { render } from "@testing-library/react";
import { MapPanel } from "@/components/map/MapPanel";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { buildPatchTree } from "@/sim/tree";

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const props = {
  tree,
  epiFor: () => emptyEpi(),
  selected: null,
  onSelect: () => {},
  onLevelChange: () => {},
};

it("renders one path per view node and changes with the level", () => {
  const { container, rerender } = render(<MapPanel {...props} level={0} />);
  expect(container.querySelectorAll("path.map-region").length).toBeGreaterThan(100);
  rerender(<MapPanel {...props} level={1} />);
  expect(container.querySelectorAll("path.map-region").length).toBe(51);
  rerender(<MapPanel {...props} level={2} />);
  expect(container.querySelectorAll("path.map-region").length).toBe(5);
});

it("shows a legend and marks the selected patch", () => {
  const { container, rerender } = render(
    <MapPanel {...props} level={2} selected={"US-NY-NYC-MN"} />,
  );
  expect(container.textContent).toMatch(/per 100k/i);
  expect(container.querySelectorAll("path.map-region.selected").length).toBe(1);
  rerender(<MapPanel {...props} level={2} selected={null} />);
  expect(container.querySelectorAll("path.map-region.selected").length).toBe(0);
});
