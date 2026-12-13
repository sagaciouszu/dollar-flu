import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS, LensStrip } from "@/components/map/LensStrip";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const setup = () => {
  const onLensChange = vi.fn();
  const onCompare = vi.fn();
  render(
    <LensStrip
      lens="infection"
      onLensChange={onLensChange}
      compareLens={null}
      onCompare={onCompare}
    />,
  );
  return { onLensChange, onCompare };
};

describe("LensStrip", () => {
  it("compares only after the hold window, and returns on release", () => {
    const { onCompare } = setup();
    const chip = screen.getByRole("button", { name: "CAPACITY" });
    fireEvent.pointerDown(chip);
    expect(onCompare).not.toHaveBeenCalledWith("capacity");
    vi.advanceTimersByTime(HOLD_MS);
    expect(onCompare).toHaveBeenCalledWith("capacity");
    fireEvent.pointerUp(chip);
    expect(onCompare).toHaveBeenLastCalledWith(null);
  });

  it("selects on a quick click", () => {
    const { onLensChange } = setup();
    const chip = screen.getByRole("button", { name: "CAPACITY" });
    fireEvent.pointerDown(chip);
    fireEvent.pointerUp(chip);
    fireEvent.click(chip);
    expect(onLensChange).toHaveBeenCalledWith("capacity");
  });

  it("does not select the lens a hold compared", () => {
    const { onLensChange } = setup();
    const chip = screen.getByRole("button", { name: "CAPACITY" });
    fireEvent.pointerDown(chip);
    vi.advanceTimersByTime(HOLD_MS);
    fireEvent.pointerUp(chip);
    fireEvent.click(chip);
    expect(onLensChange).not.toHaveBeenCalled();
  });

  it("cancels the comparison when the pointer leaves the chip", () => {
    const { onCompare } = setup();
    const chip = screen.getByRole("button", { name: "CIVIL ORDER" });
    fireEvent.pointerDown(chip);
    vi.advanceTimersByTime(HOLD_MS);
    fireEvent.pointerLeave(chip);
    expect(onCompare).toHaveBeenLastCalledWith(null);
  });

  it("marks the active lens pressed", () => {
    setup();
    expect(screen.getByRole("button", { name: "INFECTION" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
