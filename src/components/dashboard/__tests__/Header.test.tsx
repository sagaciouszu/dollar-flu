import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, vi } from "vitest";
import { Header } from "@/components/dashboard/Header";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  // Silence the one-time controls callout so it cannot collide with the
  // controls trigger in queries.
  try {
    window.localStorage.setItem("dollar-flu:controls-hint", "1");
  } catch {
    // jsdom storage unavailable: the hint renders but tests still pass
  }
  useSandbox.setState({ playing: false, day: 0, speed: 4 });
});

it("renders the command bar with the SHD authorship line", () => {
  render(<Header />);
  expect(screen.getByText(/SHD \/\/ ISAC/i)).toBeInTheDocument();
});

it("keeps a single filled transport action", () => {
  render(<Header />);
  const solid = document.querySelectorAll("[data-variant='solid']");
  expect(solid.length).toBeLessThanOrEqual(1);
});

it("shows the padded timecode, date and LIVE status while playing", () => {
  useSandbox.setState({ playing: true, day: 42 });
  render(<Header />);
  expect(screen.getByText("T+042")).toBeInTheDocument();
  expect(screen.getByText(/LIVE/i)).toBeInTheDocument();
});

it("plays and pauses from the solid transport button", async () => {
  const play = vi.fn();
  const pause = vi.fn();
  useSandbox.setState({ playing: false, play, pause });
  const user = userEvent.setup();
  const { unmount } = render(<Header />);
  await user.click(screen.getByRole("button", { name: /^play$/i }));
  expect(play).toHaveBeenCalled();
  unmount();

  useSandbox.setState({ playing: true });
  render(<Header />);
  await user.click(screen.getByRole("button", { name: /^pause$/i }));
  expect(pause).toHaveBeenCalled();
});

it("steps one day and sets speed from the transport", async () => {
  const stepOnce = vi.fn();
  const setSpeed = vi.fn();
  useSandbox.setState({ stepOnce, setSpeed, speed: 4 });
  const user = userEvent.setup();
  render(<Header />);
  await user.click(screen.getByRole("button", { name: /step one day/i }));
  expect(stepOnce).toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: /playback speed 16/i }));
  expect(setSpeed).toHaveBeenCalledWith(16);
  expect(screen.getByRole("button", { name: /playback speed 4/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("shows the run seed and the controls action", () => {
  const seed = useSandbox.getState().config.seed;
  render(<Header />);
  expect(screen.getByText(`SEED ${seed}`)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /sandbox controls/i })).toBeInTheDocument();
});

it("fits narrow viewports: tagline and speeds are md-only, Archive is icon-only below md", () => {
  render(<Header />);
  const tagline = screen.getByText("Outbreak Simulation");
  expect(tagline.className).toContain("hidden");
  expect(tagline.className).toContain("md:inline");
  const speedGroup = screen.getByRole("button", { name: /^playback speed 1×$/i }).parentElement;
  expect(speedGroup?.className).toContain("hidden");
  expect(speedGroup?.className).toContain("md:flex");
  const archive = screen.getByRole("button", { name: /^archive$/i });
  expect(archive).toHaveAttribute("aria-label", "Archive");
  const archiveLabel = screen.getByText("Archive");
  expect(archiveLabel.className).toContain("hidden");
  expect(archiveLabel.className).toContain("md:inline");
  expect(archiveLabel.closest("button")).toBe(archive);
  expect(screen.getByRole("button", { name: /sandbox controls/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /more options/i })).toBeInTheDocument();
});

it("keeps About and Debug in the overflow menu", async () => {
  const user = userEvent.setup();
  render(<Header />);
  const trigger = screen.getByRole("button", { name: /more options/i });
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: /about the model/i })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: /debug log/i })).toBeInTheDocument();
});
