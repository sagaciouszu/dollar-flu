import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RegionDetail } from "@/components/map/RegionDetail";
import { emptyEpi } from "@/sim/aggregate";
import { PRESETS } from "@/sim/presets";
import type { PatchEpi } from "@/sim/types";
import { ordersOf, useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.getState().applyPreset("canon");
  useSandbox.setState({ autoAdvance: false, day: 0 });
});

const sick = (h: number): PatchEpi => ({ ...emptyEpi(), i: [2_000, 0, 0], h });

const renderDetail = (overrides: Partial<Parameters<typeof RegionDetail>[0]> = {}) => {
  const onClose = vi.fn();
  const props = {
    patch: "US-NY-NYC-MN",
    name: "Manhattan",
    state: sick(0),
    population: 100_000,
    params: { ...PRESETS.canon.params, capacityPer100k: 100 },
    contactModifier: 1,
    growing: 0,
    regions: 5,
    onClose,
    ...overrides,
  };
  const view = render(<RegionDetail {...props} />);
  return { ...view, onClose, props };
};

describe("RegionDetail", () => {
  it("names the region and reads its real numbers", () => {
    renderDetail();
    const detail = screen.getByTestId("region-detail");
    expect(detail).toHaveTextContent("US-NY-NYC-MN");
    expect(detail).toHaveTextContent("Manhattan");
    expect(detail).toHaveTextContent("ACTIVE");
    expect(detail).toHaveTextContent("PER 100K");
    expect(detail).toHaveTextContent("RT");
    expect(detail).toHaveTextContent("WARDS");
  });

  it("offers the orders its state calls for: surge on high load", () => {
    renderDetail({ state: sick(150) });
    expect(screen.getByRole("button", { name: /surge hospital beds/i })).toBeInTheDocument();
    expect(screen.getByTestId("region-detail")).toHaveTextContent(/wards near capacity/i);
  });

  it("issues an order through the same store action an event uses", () => {
    renderDetail({ state: sick(150) });
    fireEvent.click(screen.getByRole("button", { name: /surge hospital beds/i }));
    const issued = ordersOf(useSandbox.getState().resolutions).find(
      (entry) => entry.directiveId === "surge-beds",
    );
    expect(issued).toBeDefined();
    expect(issued?.eventId).toBe("hotspot:US-NY-NYC-MN:0");
    expect(useSandbox.getState().config.interventions.some((entry) => entry.kind === "surge")).toBe(
      true,
    );
    expect(screen.getByTestId("region-detail")).toHaveTextContent(/ISSUED/i);
  });

  it("offers no second order for the same region and day", () => {
    renderDetail({ state: sick(150) });
    fireEvent.click(screen.getByRole("button", { name: /surge hospital beds/i }));
    expect(screen.queryByRole("button", { name: /surge hospital beds/i })).not.toBeInTheDocument();
  });

  it("raises unverified talk and lets the player answer it", () => {
    renderDetail({ state: sick(150) });
    const rumour = screen.getByTestId("rumour");
    expect(rumour).toHaveTextContent(/unverified talk/i);
    fireEvent.click(screen.getByRole("button", { name: "VERIFY" }));
    expect(useSandbox.getState().rumours.at(-1)?.status).toBe("verifying");
    expect(screen.getByTestId("rumour")).toHaveTextContent(/confirmation clears/i);
    fireEvent.click(screen.getByRole("button", { name: "ACT" }));
    expect(useSandbox.getState().rumours.at(-1)?.status).toBe("acted");
  });

  it("closes from the header control", () => {
    const { onClose } = renderDetail();
    fireEvent.click(screen.getByRole("button", { name: /close region detail/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
