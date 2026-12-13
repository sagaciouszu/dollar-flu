import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { HOLD_MS } from "@/components/map/LensStrip";
import { resetLensCompareCache } from "@/components/map/lens-compare-flag";
import { MapPanel } from "@/components/map/MapPanel";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { buildPatchTree } from "@/sim/tree";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  resetLensCompareCache();
});

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const props = {
  tree,
  epiFor: () => emptyEpi(),
  selected: null,
  onSelect: () => {},
  onLevelChange: () => {},
};

it("paints the held lens and returns to the active one", () => {
  vi.useFakeTimers();
  try {
    window.history.replaceState(null, "", "/?lensCompare=1");
    resetLensCompareCache();
    render(<MapPanel {...props} level={2} />);
    const chip = screen.getByRole("button", { name: "CAPACITY" });
    fireEvent.pointerDown(chip);
    act(() => vi.advanceTimersByTime(HOLD_MS));
    expect(screen.getByText("Hospital load")).toBeInTheDocument();
    fireEvent.pointerUp(chip);
    expect(screen.getByText("Active per 100k")).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
    resetLensCompareCache();
  }
});

it("lists the top regions under the lens and points the map at them on hover", () => {
  const { container } = render(<MapPanel {...props} level={2} />);
  const chips = within(screen.getByLabelText("Region index")).getAllByRole("button");
  expect(chips).toHaveLength(5);
  expect(container.querySelectorAll("path.map-region.highlighted")).toHaveLength(0);
  fireEvent.mouseEnter(chips[0]);
  expect(container.querySelectorAll("path.map-region.highlighted")).toHaveLength(1);
  fireEvent.mouseLeave(chips[0]);
  expect(container.querySelectorAll("path.map-region.highlighted")).toHaveLength(0);
});

it("selects a region from the index strip", () => {
  const onSelect = vi.fn();
  render(<MapPanel {...props} level={2} onSelect={onSelect} />);
  fireEvent.click(within(screen.getByLabelText("Region index")).getAllByRole("button")[0]);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("keeps MapPanel under 150 lines", async () => {
  const source = readFileSync("src/components/map/MapPanel.tsx", "utf8");
  expect(source.split("\n").length).toBeLessThan(150);
});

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

it("switches the choropleth lens and its legend from the map chrome", () => {
  render(<MapPanel {...props} level={2} />);
  expect(screen.getByText("Active per 100k")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "CAPACITY" }));
  expect(screen.getByText("Hospital load")).toBeInTheDocument();
});

it("does not capture the pointer on a plain click, so region selection fires", () => {
  const onSelect = vi.fn();
  const { container } = render(<MapPanel {...props} level={0} onSelect={onSelect} />);
  const svg = container.querySelector("svg[role='group']") as SVGSVGElement;
  const region = container.querySelector("path.map-region") as SVGPathElement;
  const capture = vi.fn();
  svg.setPointerCapture = capture;
  svg.releasePointerCapture = vi.fn();

  fireEvent.pointerDown(region, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(region, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.click(region);

  expect(capture).not.toHaveBeenCalled();
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("captures the pointer once a drag starts and suppresses the trailing click", () => {
  const onSelect = vi.fn();
  const { container } = render(<MapPanel {...props} level={0} onSelect={onSelect} />);
  const svg = container.querySelector("svg[role='group']") as SVGSVGElement;
  const region = container.querySelector("path.map-region") as SVGPathElement;
  const capture = vi.fn();
  svg.setPointerCapture = capture;
  svg.releasePointerCapture = vi.fn();

  fireEvent.pointerDown(region, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerMove(svg, { pointerId: 1, clientX: 40, clientY: 30 });

  expect(capture).toHaveBeenCalledWith(1);

  fireEvent.pointerUp(svg, { pointerId: 1, clientX: 40, clientY: 30 });
  fireEvent.click(region);

  expect(onSelect).not.toHaveBeenCalled();
});

it("keeps dragging when the pointer leaves the map mid-press", () => {
  const { container } = render(<MapPanel {...props} level={0} />);
  const svg = container.querySelector("svg[role='group']") as SVGSVGElement;
  const region = container.querySelector("path.map-region") as SVGPathElement;
  const capture = vi.fn();
  svg.setPointerCapture = capture;
  svg.releasePointerCapture = vi.fn();

  fireEvent.pointerDown(region, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerLeave(svg, { pointerId: 1, clientX: 600, clientY: 400, buttons: 1 });
  fireEvent.pointerMove(svg, { pointerId: 1, clientX: 40, clientY: 30 });

  expect(capture).toHaveBeenCalledWith(1);
});
