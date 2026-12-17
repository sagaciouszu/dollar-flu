import { describe, expect, it, vi } from "vitest";
import { installChunkReload, shouldReloadAfterChunkError } from "@/lib/chunk-reload";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("shouldReloadAfterChunkError", () => {
  it("reloads on the first stale-chunk failure and records it", () => {
    const storage = fakeStorage();
    expect(shouldReloadAfterChunkError(1_000, storage)).toBe(true);
    expect(storage.getItem("dollar-flu:chunk-reload-at")).toBe("1000");
  });

  it("does not reload again inside the window, so a broken deploy cannot loop", () => {
    const storage = fakeStorage();
    expect(shouldReloadAfterChunkError(1_000, storage)).toBe(true);
    expect(shouldReloadAfterChunkError(3_000, storage)).toBe(false);
    expect(shouldReloadAfterChunkError(9_000, storage)).toBe(false);
  });

  it("reloads again once the window has passed", () => {
    const storage = fakeStorage({ "dollar-flu:chunk-reload-at": "1000" });
    expect(shouldReloadAfterChunkError(12_000, storage)).toBe(true);
  });

  it("reloads when the stored value is corrupt", () => {
    const storage = fakeStorage({ "dollar-flu:chunk-reload-at": "not-a-number" });
    expect(shouldReloadAfterChunkError(1_000, storage)).toBe(true);
  });
});

describe("installChunkReload", () => {
  const host = () => {
    const listeners = new Map<string, (event: Event) => void>();
    const reload = vi.fn();
    return {
      listeners,
      reload,
      win: {
        addEventListener: (type: string, listener: (event: Event) => void) => {
          listeners.set(type, listener);
        },
        location: { reload },
        sessionStorage: fakeStorage(),
      },
    };
  };

  it("reloads on a preload error and cancels the throw", () => {
    const { listeners, reload, win } = host();
    installChunkReload(win);
    const event = new Event("vite:preloadError", { cancelable: true });
    listeners.get("vite:preloadError")?.(event);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves the throw alone when a reload was just tried", () => {
    const { listeners, reload, win } = host();
    installChunkReload(win);
    const listener = listeners.get("vite:preloadError");
    listener?.(new Event("vite:preloadError", { cancelable: true }));
    const second = new Event("vite:preloadError", { cancelable: true });
    listener?.(second);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.defaultPrevented).toBe(false);
  });
});
