import { render, screen } from "@testing-library/react";
import { TeamStrip } from "@/components/command/TeamStrip";

it("names the four SHD desks with a status word", () => {
  render(<TeamStrip />);
  for (const callsign of ["ORACLE", "MEDIC", "WARDEN", "COURIER"]) {
    expect(screen.getByText(callsign)).toBeInTheDocument();
  }
  expect(screen.getAllByText(/NOMINAL|STRAINED|CRITICAL|OFFLINE/).length).toBeGreaterThanOrEqual(4);
});
