import { render } from "@testing-library/react";
import { HudOverlay } from "../HudOverlay";

it("keeps the HUD overlay out of the pointer path", () => {
  const { container } = render(<HudOverlay />);
  const overlay = container.firstElementChild as HTMLElement;
  expect(overlay.getAttribute("aria-hidden")).toBe("true");
  expect(overlay.className).toMatch(/pointer-events-none/);
});
