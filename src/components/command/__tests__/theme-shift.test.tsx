import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ThemeShift } from "@/components/command/ThemeShift";
import { BLACKOUT, COLD_FILE, shiftPalette } from "@/lib/theme-shift";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const root = document.documentElement;

function setTrust(trust: number) {
  const { config } = useSandbox.getState();
  act(() => {
    useSandbox.setState({
      day: 0,
      config: { ...config, trustGovernment: trust, trustPublicHealth: trust, strain: 0 },
    });
  });
}

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
  useSandbox.setState({ lastArrivalKey: null });
});

afterEach(() => {
  cleanup();
  useSandbox.getState().applyPreset("canon");
  useSandbox.setState({ lastArrivalKey: null });
});

describe("ThemeShift", () => {
  it("paints Cold File onto the root at the ordinary watch", () => {
    setTrust(0.6);
    render(<ThemeShift />);
    expect(root.getAttribute("data-shift")).toBe("stable");
    expect(root.getAttribute("data-shift-motion")).toBe("full");
    expect(root.style.getPropertyValue("--background")).toBe(COLD_FILE.background);
    expect(root.style.getPropertyValue("--primary")).toBe(COLD_FILE.primary);
    expect(root.style.getPropertyValue("--shift-t")).toBe("0");
    expect(root.getAttribute("data-shift-bleed")).toBe("0.000");
  });

  it("moves the root tokens as the condition worsens", () => {
    setTrust(0.6);
    render(<ThemeShift />);
    setTrust(0.3);
    const strained = shiftPalette(0.35);
    expect(root.getAttribute("data-shift")).toBe("strained");
    expect(root.style.getPropertyValue("--background")).toBe(strained.background);
    expect(root.style.getPropertyValue("--primary")).toBe(strained.primary);
    expect(root.style.getPropertyValue("--muted-foreground")).toBe(strained.mutedForeground);
    expect(root.style.getPropertyValue("--shift-t")).toBe("0.35");
    expect(Number(root.getAttribute("data-shift-glow"))).toBeCloseTo(0.35);

    setTrust(0.05);
    expect(root.getAttribute("data-shift")).toBe("collapsed");
    expect(root.style.getPropertyValue("--background")).toBe(BLACKOUT.background);
    expect(root.style.getPropertyValue("--destructive")).toBe(BLACKOUT.destructive);
    expect(root.style.getPropertyValue("--shift-t")).toBe("1");
    expect(root.getAttribute("data-shift-bleed")).toBe("0.220");
  });

  it("plays one attention pulse per worsening change", () => {
    setTrust(0.6);
    render(<ThemeShift />);
    expect(screen.queryByTestId("shift-pulse")).not.toBeInTheDocument();
    setTrust(0.3);
    expect(screen.getByTestId("shift-pulse")).toHaveAttribute("data-pulse", "1");
    setTrust(0.3);
    expect(screen.getAllByTestId("shift-pulse")).toHaveLength(1);
    expect(screen.getByTestId("shift-pulse")).toHaveAttribute("data-pulse", "1");
    setTrust(0.05);
    expect(screen.getByTestId("shift-pulse")).toHaveAttribute("data-pulse", "2");
  });

  it("pulses when an interrupting event arrives", () => {
    setTrust(0.05);
    render(<ThemeShift />);
    expect(screen.queryByTestId("shift-pulse")).not.toBeInTheDocument();
    act(() => {
      const arrival: EventRecord = {
        id: "theme-test-arrival",
        day: 0,
        level: 2,
        title: "Capacity warning",
        body: "Beds are gone.",
        severity: "danger",
        actions: ["mask-up"],
      };
      useSandbox.setState({
        events: [...useSandbox.getState().events, arrival],
        lastArrivalKey: arrival.id,
      });
    });
    expect(screen.getByTestId("shift-pulse")).toBeInTheDocument();
  });

  it("drops the pulse and the blur when motion is reduced", () => {
    setTrust(0.6);
    render(<ThemeShift reducedMotion />);
    expect(root.getAttribute("data-shift-motion")).toBe("reduced");
    expect(root.style.getPropertyValue("--shift-blur")).toBe("0");
    setTrust(0.3);
    expect(root.getAttribute("data-shift")).toBe("strained");
    expect(root.style.getPropertyValue("--shift-glow")).toBe("0.350");
    expect(screen.queryByTestId("shift-pulse")).not.toBeInTheDocument();
  });
});
