import { render } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PixiLabels } from "@/components/map/pixi/pixi-labels";

const WIDTH = 960;
const HEIGHT = 540;
const PARENT = { width: 1000, height: 500 };

/** The uniform fit the Pixi stage applies: scale to fit, then centre. */
const scale = Math.min(PARENT.width / WIDTH, PARENT.height / HEIGHT);
const originX = (PARENT.width - WIDTH * scale) / 2;
const originY = (PARENT.height - HEIGHT * scale) / 2;

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  private callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe() {}
  unobserve() {}
  disconnect() {}

  emit(width: number, height: number) {
    this.callback(
      [{ contentRect: { width, height } } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
}

beforeEach(() => {
  MockResizeObserver.instances = [];
  vi.stubGlobal("ResizeObserver", MockResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderLabels(
  labels: Parameters<typeof PixiLabels>[0]["labels"],
  view?: Parameters<typeof PixiLabels>[0]["view"],
) {
  const utils = render(
    <div>
      <PixiLabels labels={labels} width={WIDTH} height={HEIGHT} view={view} />
    </div>,
  );
  act(() => {
    MockResizeObserver.instances[0]?.emit(PARENT.width, PARENT.height);
  });
  return utils;
}

describe("PixiLabels", () => {
  it("renders one span per label inside an aria-hidden overlay", () => {
    const { container } = renderLabels([
      { id: "a", text: "Manhattan", point: [480, 270] },
      { id: "b", text: "Brooklyn", point: [600, 300] },
    ]);

    const overlay = container.querySelector("[aria-hidden='true']");
    expect(overlay).toBeInTheDocument();
    const spans = container.querySelectorAll("span");
    expect(spans).toHaveLength(2);
    expect(spans[0]).toHaveTextContent("Manhattan");
    expect(spans[1]).toHaveTextContent("Brooklyn");
  });

  it("positions labels with the stage's fit-and-centre formula", () => {
    const point: [number, number] = [480, 270];
    const { container } = renderLabels([{ id: "a", text: "Midtown", point }]);

    const span = container.querySelector("span");
    expect(span).not.toBeNull();
    expect(Number.parseFloat(span?.style.left ?? "")).toBeCloseTo(originX + point[0] * scale, 5);
    expect(Number.parseFloat(span?.style.top ?? "")).toBeCloseTo(originY + point[1] * scale, 5);
  });

  it("shifts text by anchor, defaulting to middle", () => {
    const { container } = renderLabels([
      { id: "start", text: "Start", point: [0, 0], anchor: "start" },
      { id: "middle", text: "Middle", point: [0, 0] },
      { id: "end", text: "End", point: [0, 0], anchor: "end" },
    ]);

    const spans = container.querySelectorAll("span");
    expect(spans[0]?.style.transform).toBe("translateX(0%)");
    expect(spans[1]?.style.transform).toBe("translateX(-50%)");
    expect(spans[2]?.style.transform).toBe("translateX(-100%)");
  });

  it("keeps the text at 12px and moves only its position when the map zooms", () => {
    const point: [number, number] = [480, 270];
    const view = { k: 3, x: 10, y: -5 };
    const { container } = renderLabels([{ id: "a", text: "Midtown", point }], view);

    const zoomed = Math.min(PARENT.width / WIDTH, PARENT.height / HEIGHT);
    const scale = zoomed * view.k;
    const originX =
      (PARENT.width - WIDTH * zoomed) / 2 + zoomed * ((1 - view.k) * (WIDTH / 2) + view.x);
    const originY =
      (PARENT.height - HEIGHT * zoomed) / 2 + zoomed * ((1 - view.k) * (HEIGHT / 2) + view.y);
    const span = container.querySelector("span");
    expect(Number.parseFloat(span?.style.left ?? "")).toBeCloseTo(originX + point[0] * scale, 2);
    expect(Number.parseFloat(span?.style.top ?? "")).toBeCloseTo(originY + point[1] * scale, 2);
    // DOM text is never scaled: its CSS size is the screen size at every zoom.
    expect(span?.style.fontSize).toBe("");
    expect(span?.style.transform).toBe("translateX(-50%)");
    expect(span?.className).toContain("text-xs");
  });

  it("renders no label spans for an empty list", () => {
    const { container } = renderLabels([]);
    expect(container.querySelectorAll("span")).toHaveLength(0);
  });
});
