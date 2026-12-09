import { fireEvent, render, screen } from "@testing-library/react";
import { MapLegend } from "@/components/map/MapLegend";

it("expands the key and highlights marker classes on demand", () => {
  const calls: Array<string | null> = [];
  render(
    <MapLegend
      level={2}
      hasLinks
      hasMilestones
      onHighlight={(kind) => {
        calls.push(kind);
      }}
    />,
  );

  // Collapsed by default: only the ramp line is visible.
  expect(screen.queryByText(/travel routes/i)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /legend/i }));

  expect(screen.getByText(/travel routes/i)).toBeInTheDocument();

  const events = screen.getByRole("button", { name: /events/i });
  fireEvent.mouseEnter(events);
  expect(calls).toContain("milestones");

  fireEvent.mouseLeave(events);
  expect(calls[calls.length - 1]).toBeNull();
});

it("drops the POI key when the view has no POIs", () => {
  render(<MapLegend level={0} hasLinks hasMilestones={false} />);
  fireEvent.click(screen.getByRole("button", { name: /legend/i }));
  expect(screen.queryByText("POIs")).not.toBeInTheDocument();
});
