import { fireEvent, render, screen, within } from "@testing-library/react";
import { MapLegend } from "@/components/map/MapLegend";
import { POI_COLOR, POI_SHAPE } from "@/components/map/pixi/marker-shapes";
import { NYC_POIS, POI_KIND_LABEL } from "@/data/pois";

it("expands the panel and toggles a layer", () => {
  const toggles: string[] = [];
  render(
    <MapLegend
      level={2}
      hasLinks
      hasMilestones
      hidden={new Set()}
      onToggle={(kind) => {
        toggles.push(kind);
      }}
    />,
  );

  // Collapsed by default: only the one summary line is visible.
  expect(screen.queryByText(/travel routes/i)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText(/travel routes/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /hotspots/i }));
  expect(toggles).toEqual(["hotspots"]);
});

it("marks a hidden layer as pressed-off", () => {
  render(
    <MapLegend
      level={2}
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set(["hotspots"])}
      onToggle={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  const hotspots = screen.getByRole("button", { name: /hotspots/i });
  expect(hotspots.className).not.toContain("opacity-40");
  expect(hotspots.getAttribute("aria-pressed")).toBe("false");
});

it("keys every POI the map draws with its own shape, colour and word", () => {
  render(
    <MapLegend
      level={2}
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  for (const kind of new Set(NYC_POIS.map((poi) => poi.kind))) {
    const sample = screen.getByTestId(`poi-key-${kind}`);
    expect(within(sample).getByText(POI_KIND_LABEL[kind])).toBeInTheDocument();
    expect(sample.querySelector(`[data-marker-shape="${POI_SHAPE[kind]}"]`)).toBeTruthy();
    expect(sample.querySelector(`[data-marker-color="${POI_COLOR[kind]}"]`)).toBeTruthy();
  }
});

it("drops the POI key when the view has no POIs", () => {
  render(
    <MapLegend level={0} hasLinks hasMilestones={false} hidden={new Set()} onToggle={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.queryByText("POIs")).not.toBeInTheDocument();
});

it("summarises the live map signals", () => {
  render(
    <MapLegend
      level={2}
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
      hotspots={{ count: 12, growing: 3, over: 2 }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText(/12 signals/i)).toBeInTheDocument();
  expect(screen.getByText(/3 growing/i)).toBeInTheDocument();
});

it("swaps title and scale with the active lens", () => {
  render(
    <MapLegend
      level={2}
      lens="capacity"
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
    />,
  );
  expect(screen.getByText("Hospital load")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText("Scale")).toBeInTheDocument();
  expect(screen.getByText("150%+")).toBeInTheDocument();
});

it("reads both lenses while comparing and paints with B", () => {
  render(
    <MapLegend
      level={2}
      lens="infection"
      compareLens="capacity"
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  const ab = screen.getByLabelText("Lens comparison");
  expect(within(ab).getByText("A // INFECTION")).toBeInTheDocument();
  expect(within(ab).getByText("B // CAPACITY")).toBeInTheDocument();
  expect(screen.getByText("Hospital load")).toBeInTheDocument();
});

it("summarises the active layers and resets them in one tap", () => {
  const onReset = vi.fn();
  render(
    <MapLegend
      level={2}
      hasLinks
      hasMilestones
      hidden={new Set(["hotspots", "pois"])}
      onToggle={() => {}}
      onReset={onReset}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText(/4 of 6 layers active/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /reset layers/i }));
  expect(onReset).toHaveBeenCalledTimes(1);
});

it("disables the layer reset when every layer is already on", () => {
  render(
    <MapLegend
      level={2}
      hasLinks
      hasMilestones
      hidden={new Set()}
      onToggle={() => {}}
      onReset={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByRole("button", { name: /reset layers/i })).toBeDisabled();
});

it("collapses the legend to one summary line by default", () => {
  render(
    <MapLegend
      level={2}
      hasLinks
      hasMilestones
      hidden={new Set()}
      onToggle={() => {}}
      hotspots={{ count: 12, growing: 3, over: 2 }}
    />,
  );
  expect(screen.getByText(/encodings/i)).toBeInTheDocument();
  expect(screen.queryByText(/prevalence/i)).not.toBeInTheDocument();
});

it("keys the scale, the Rt key and the cash POI with one glyph each", () => {
  const { container } = render(
    <MapLegend
      level={2}
      lens="capacity"
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
      hotspots={{ count: 3, growing: 1, over: 0 }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText("Hospital load")).toBeInTheDocument();
  expect(screen.getByText("Scale")).toBeInTheDocument();
  for (const concept of ["beds", "rising", "cash"]) {
    const glyph = container.querySelector(`[data-glyph="${concept}"]`);
    expect(glyph, concept).toHaveAttribute("aria-hidden", "true");
  }
  expect(screen.getByText(/Rt above 1/)).toBeInTheDocument();
  expect(screen.getByText("cash")).toBeInTheDocument();
  const drawn = [...container.querySelectorAll("[data-glyph]")].map((node) =>
    node.getAttribute("data-glyph"),
  );
  expect(new Set(drawn).size).toBe(drawn.length);
});

it("names the vaccine lens with its own glyph", () => {
  const { container } = render(
    <MapLegend
      level={0}
      lens="vaccine"
      hasLinks={false}
      hasMilestones={false}
      hidden={new Set()}
      onToggle={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /encodings/i }));
  expect(screen.getByText("Immune share")).toBeInTheDocument();
  expect(container.querySelector('[data-glyph="vaccine"]')).toHaveAttribute("aria-hidden", "true");
});
