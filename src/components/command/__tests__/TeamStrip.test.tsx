import { render, screen } from "@testing-library/react";
import { TeamStrip } from "@/components/command/TeamStrip";

it("names the four SHD desks with a status word", () => {
  const { container } = render(<TeamStrip />);
  for (const callsign of ["ORACLE", "MEDIC", "WARDEN", "COURIER"]) {
    expect(screen.getByText(callsign)).toBeInTheDocument();
  }
  expect(screen.getAllByText(/NOMINAL|STRAINED|CRITICAL|OFFLINE/).length).toBeGreaterThanOrEqual(4);
  for (const concept of ["archive", "beds", "unrest", "cash"]) {
    const glyph = container.querySelector(`[data-glyph="${concept}"]`);
    expect(glyph, concept).toHaveAttribute("aria-hidden", "true");
  }
  const drawn = [...container.querySelectorAll("[data-glyph]")].map((node) =>
    node.getAttribute("data-glyph"),
  );
  expect(new Set(drawn).size).toBe(drawn.length);
});

it("keeps the numeric metrics in the status rail, not the strip", () => {
  render(<TeamStrip />);
  // The rail already prints beds, trust, strain, cash and civil order.
  expect(screen.queryByText(/% BEDS/)).not.toBeInTheDocument();
  expect(screen.queryByText(/FILES/)).not.toBeInTheDocument();
  expect(screen.queryByText(/^NORMAL$|^HOARD$|^RUN$/)).not.toBeInTheDocument();
});
