import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { HOLD_MS } from "@/components/map/LensStrip";
import { resetLensCompareCache } from "@/components/map/lens-compare-flag";
import { MapPanel } from "@/components/map/MapPanel";
import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { buildPatchTree } from "@/sim/tree";
import type { PatchId } from "@/sim/types";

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

it("lists the top regions under the lens", () => {
  render(<MapPanel {...props} level={2} />);
  const chips = within(screen.getByLabelText("Region index")).getAllByRole("button");
  expect(chips).toHaveLength(5);
  for (const chip of chips) expect(chip).toHaveAccessibleName();
});

it("selects a region from the index strip", () => {
  const onSelect = vi.fn();
  render(<MapPanel {...props} level={2} onSelect={onSelect} />);
  fireEvent.click(within(screen.getByLabelText("Region index")).getAllByRole("button")[0]);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

function RegionHarness() {
  const [selected, setSelected] = useState<PatchId | null>(null);
  return <MapPanel {...props} level={2} selected={selected} onSelect={setSelected} />;
}

it("opens the selected region's detail from the index strip", () => {
  render(<RegionHarness />);
  fireEvent.click(within(screen.getByLabelText("Region index")).getAllByRole("button")[0]);
  expect(screen.getByTestId("region-detail")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /close region detail/i }));
  expect(screen.queryByTestId("region-detail")).not.toBeInTheDocument();
});

it("shows the chrome and the no-WebGL notice instead of a map", () => {
  const { container } = render(<MapPanel {...props} level={2} />);
  expect(screen.getByText("Outbreak Map")).toBeInTheDocument();
  expect(screen.getByRole("note")).toHaveTextContent(/webgl/i);
  expect(screen.getByText("Active per 100k")).toBeInTheDocument();
  expect(container.querySelector("svg[role='group']")).toBeNull();
});

it("compacts the chrome to the field in decision mode", () => {
  render(<MapPanel {...props} level={2} compact />);
  expect(screen.queryByText("Outbreak Map")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Region index")).not.toBeInTheDocument();
  expect(screen.getByRole("note")).toHaveTextContent(/webgl/i);
});

it("switches the choropleth lens and its legend from the map chrome", () => {
  render(<MapPanel {...props} level={2} />);
  expect(screen.getByText("Active per 100k")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "CAPACITY" }));
  expect(screen.getByText("Hospital load")).toBeInTheDocument();
});
