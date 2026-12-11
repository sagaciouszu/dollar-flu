import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Timeline } from "@/components/dashboard/Timeline";
import { useSandbox } from "@/store/sandbox";

const originals = {
  day: useSandbox.getState().day,
  engine: useSandbox.getState().engine,
  events: useSandbox.getState().events,
  seek: useSandbox.getState().seek,
};

afterEach(() => {
  useSandbox.setState(originals);
});

it("keeps the viewing-past strip and returns to live on its action", async () => {
  const seek = vi.fn();
  // Timeline reads liveDay from engine.day, a getter, so shadow it on a clone.
  const engine = Object.assign(
    Object.create(Object.getPrototypeOf(originals.engine)),
    originals.engine,
  );
  Object.defineProperty(engine, "day", { value: 9 });
  useSandbox.setState({
    day: 3,
    engine: engine as typeof originals.engine,
    events: [{ id: "e", day: 2, level: 0, title: "", body: "", severity: "info" }],
    seek,
  });
  const user = userEvent.setup();
  const { container } = render(<Timeline />);
  expect(screen.getByText(/viewing d3/i)).toBeInTheDocument();
  expect(screen.getByText(/live d9/i)).toBeInTheDocument();
  // Event ticks sit on the track at their day position.
  const tick = container.querySelector('[style*="left"]');
  expect(tick).not.toBeNull();
  await user.click(screen.getByRole("button", { name: /return to live/i }));
  expect(seek).toHaveBeenCalledWith(9);
});
