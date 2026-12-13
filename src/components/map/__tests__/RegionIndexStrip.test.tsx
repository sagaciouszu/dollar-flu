import { fireEvent, render, screen } from "@testing-library/react";
import { RegionIndexStrip } from "@/components/map/RegionIndexStrip";

const entries = [
  { id: "a", name: "Alpha", value: 3, label: "3/100k" },
  { id: "b", name: "Bravo", value: 2, label: "2/100k" },
];

it("lists the regions under the active lens and selects on click", () => {
  const onSelect = vi.fn();
  render(<RegionIndexStrip entries={entries} onSelect={onSelect} />);
  fireEvent.click(screen.getByRole("button", { name: /Alpha/ }));
  expect(onSelect).toHaveBeenCalledWith("a");
});

it("highlights a region on hover and clears it on leave", () => {
  const onHover = vi.fn();
  render(<RegionIndexStrip entries={entries} onSelect={() => {}} onHover={onHover} />);
  const chip = screen.getByRole("button", { name: /Alpha/ });
  fireEvent.mouseEnter(chip);
  expect(onHover).toHaveBeenCalledWith("a");
  fireEvent.mouseLeave(chip);
  expect(onHover).toHaveBeenLastCalledWith(null);
});

it("marks the highlighted chip pressed", () => {
  render(<RegionIndexStrip entries={entries} highlighted="b" onSelect={() => {}} />);
  expect(screen.getByRole("button", { name: /Bravo/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /Alpha/ })).toHaveAttribute("aria-pressed", "false");
});
