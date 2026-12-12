import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HOLD_TO_CONFIRM_MS, HoldButton } from "@/components/shd/kit";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const renderHold = (onConfirm: () => void) =>
  render(
    <HoldButton onConfirm={onConfirm} reason="Permanent order - cannot be taken back.">
      Order a lockdown
    </HoldButton>,
  );

it("does not confirm on a click alone", () => {
  const onConfirm = vi.fn();
  renderHold(onConfirm);
  fireEvent.click(screen.getByRole("button", { name: /order a lockdown/i }));
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS * 2);
  });
  expect(onConfirm).not.toHaveBeenCalled();
});

it("confirms after a completed pointer hold", () => {
  const onConfirm = vi.fn();
  renderHold(onConfirm);
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  fireEvent.pointerDown(button, { button: 0 });
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS - 80);
  });
  expect(onConfirm).not.toHaveBeenCalled();
  act(() => {
    vi.advanceTimersByTime(120);
  });
  expect(onConfirm).toHaveBeenCalledTimes(1);
  fireEvent.pointerUp(button);
});

it("cancels a pointer hold released early", () => {
  const onConfirm = vi.fn();
  renderHold(onConfirm);
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  fireEvent.pointerDown(button, { button: 0 });
  act(() => {
    vi.advanceTimersByTime(200);
  });
  fireEvent.pointerUp(button);
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS * 2);
  });
  expect(onConfirm).not.toHaveBeenCalled();
});

it("confirms after a completed keyboard hold on Enter", () => {
  const onConfirm = vi.fn();
  renderHold(onConfirm);
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  fireEvent.keyDown(button, { key: "Enter" });
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS);
  });
  expect(onConfirm).toHaveBeenCalledTimes(1);
  fireEvent.keyUp(button, { key: "Enter" });
});

it("confirms after a completed keyboard hold on Space", () => {
  const onConfirm = vi.fn();
  renderHold(onConfirm);
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  fireEvent.keyDown(button, { key: " " });
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS);
  });
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it("shows the hold reason through aria-describedby", () => {
  renderHold(() => {});
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  const describedBy = button.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy!)).toHaveTextContent(/cannot be taken back/i);
});

it("shows visible progress while the hold runs", () => {
  renderHold(() => {});
  const button = screen.getByRole("button", { name: /order a lockdown/i });
  expect(button).toHaveAttribute("data-hold-progress", "0");
  fireEvent.pointerDown(button, { button: 0 });
  act(() => {
    vi.advanceTimersByTime(HOLD_TO_CONFIRM_MS / 2);
  });
  expect(Number(button.getAttribute("data-hold-progress"))).toBeGreaterThan(0);
  fireEvent.pointerUp(button);
});
