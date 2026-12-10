import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { RunControls } from "@/components/dashboard/RunControls";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";

const originals = {
  seek: useSandbox.getState().seek,
  play: useSandbox.getState().play,
  pause: useSandbox.getState().pause,
};

beforeEach(() => {
  useSandbox.setState({
    day: 0,
    playing: false,
    events: [],
    seek: originals.seek,
    play: originals.play,
    pause: originals.pause,
  });
});

it("seeks to the next event", () => {
  const seek = vi.fn();
  const original = useSandbox.getState().seek;
  useSandbox.setState({
    day: 2,
    events: [{ id: "e", day: 5, level: 0, title: "", body: "", severity: "info" }],
    seek,
  });
  render(<RunControls />);
  fireEvent.click(screen.getByRole("button", { name: /next event/i }));
  expect(seek).toHaveBeenCalledWith(5);
  useSandbox.setState({ seek: original });
});

it("steps one day at a time", () => {
  const seek = vi.fn();
  useSandbox.setState({ day: 4, seek });
  render(<RunControls />);
  fireEvent.click(screen.getByRole("button", { name: /previous day/i }));
  expect(seek).toHaveBeenCalledWith(3);
  fireEvent.click(screen.getByRole("button", { name: /next day/i }));
  expect(seek).toHaveBeenCalledWith(5);
});

it("disables steps at the horizon bounds and event jumps without events", () => {
  const { unmount } = render(<RunControls />);
  expect(screen.getByRole("button", { name: /previous day/i })).toBeDisabled();
  expect(screen.getByRole("button", { name: /previous event/i })).toBeDisabled();
  expect(screen.getByRole("button", { name: /next event/i })).toBeDisabled();
  unmount();

  useSandbox.setState({ day: HORIZON_DAYS });
  render(<RunControls />);
  expect(screen.getByRole("button", { name: /next day/i })).toBeDisabled();
});

it("plays and pauses the run", () => {
  const play = vi.fn();
  const pause = vi.fn();
  useSandbox.setState({ playing: false, play, pause });
  const { unmount } = render(<RunControls />);
  fireEvent.click(screen.getByRole("button", { name: /^play/i }));
  expect(play).toHaveBeenCalled();
  unmount();

  useSandbox.setState({ playing: true });
  render(<RunControls />);
  fireEvent.click(screen.getByRole("button", { name: /^pause/i }));
  expect(pause).toHaveBeenCalled();
});
