import { render } from "@testing-library/react";
import { Radar } from "lucide-react";
import { HudOverlay } from "../HudOverlay";
import { Panel } from "../Panel";
import { SectionHeader } from "../SectionHeader";
import { StatusBadge } from "../StatusBadge";

it("renders a bracketed panel with its header and body", () => {
  const { container, getByText } = render(
    <Panel>
      <SectionHeader icon={Radar} title="Outbreak Map" />
      <p>body</p>
    </Panel>,
  );
  getByText("Outbreak Map");
  getByText("body");
  expect(container.querySelectorAll(".shd-panel").length).toBe(1);
  expect(container.querySelectorAll(".shd-corner").length).toBe(4);
});

it("renders status badges per status", () => {
  const { getByText } = render(
    <>
      <StatusBadge status="nominal">SHD-01</StatusBadge>
      <StatusBadge status="critical">DARK ZONE</StatusBadge>
    </>,
  );
  expect(getByText("SHD-01").className).toMatch(/shd-status-nominal/);
  expect(getByText("DARK ZONE").className).toMatch(/shd-status-critical/);
});

it("keeps the HUD overlay out of the pointer path", () => {
  const { container } = render(<HudOverlay />);
  const overlay = container.firstElementChild as HTMLElement;
  expect(overlay.getAttribute("aria-hidden")).toBe("true");
  expect(overlay.className).toMatch(/pointer-events-none/);
});
