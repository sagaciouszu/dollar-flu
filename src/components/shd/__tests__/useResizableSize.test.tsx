import { act, renderHook } from "@testing-library/react";
import { useResizableSize } from "@/components/shd/useResizableSize";

const options = { storageKey: "test:size", initial: 400, min: 320, max: 640 };

beforeEach(() => localStorage.clear());

it("clamps the size and persists it", () => {
  const { result } = renderHook(() => useResizableSize(options));
  expect(result.current.size).toBe(400);
  act(() => result.current.setSize(10_000));
  expect(result.current.size).toBe(640);
  expect(localStorage.getItem("test:size")).toBe("640");
  act(() => result.current.setSize(0));
  expect(result.current.size).toBe(320);
});

it("restores a stored size on mount", () => {
  localStorage.setItem("test:size", "512");
  const { result } = renderHook(() => useResizableSize(options));
  expect(result.current.size).toBe(512);
});

it("grows toward the left with ArrowLeft and shrinks with ArrowRight", () => {
  const { result } = renderHook(() => useResizableSize(options));
  const press = (key: string) =>
    act(() =>
      result.current.handleProps.onKeyDown({
        key,
        preventDefault: () => {},
      } as never),
    );
  press("ArrowLeft");
  expect(result.current.size).toBe(416);
  press("ArrowRight");
  press("ArrowRight");
  expect(result.current.size).toBe(384);
});

it("grows downward with ArrowDown when the panel is below the handle", () => {
  const { result } = renderHook(() => useResizableSize({ ...options, direction: "down" }));
  const press = (key: string) =>
    act(() =>
      result.current.handleProps.onKeyDown({
        key,
        preventDefault: () => {},
      } as never),
    );
  press("ArrowDown");
  expect(result.current.size).toBe(416);
  press("ArrowUp");
  expect(result.current.size).toBe(400);
});
