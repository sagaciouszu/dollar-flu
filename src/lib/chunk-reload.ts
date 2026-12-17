/** Where the last stale-chunk reload is recorded, in session storage. */
export const CHUNK_RELOAD_KEY = "dollar-flu:chunk-reload-at";

/** How long after a reload another stale chunk is treated as a real fault. */
const RELOAD_WINDOW_MS = 10_000;

type ReloadStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * A tab that outlived a deploy holds an old index referencing chunks the new
 * deploy removed. Reloading fetches the current index. True when a reload
 * should be tried, and records it so a genuinely broken deploy cannot loop.
 */
export function shouldReloadAfterChunkError(now: number, storage: ReloadStorage): boolean {
  const last = Number(storage.getItem(CHUNK_RELOAD_KEY) ?? 0);
  if (Number.isFinite(last) && last > 0 && now - last < RELOAD_WINDOW_MS) return false;
  storage.setItem(CHUNK_RELOAD_KEY, String(now));
  return true;
}

/** What the recovery needs from the window; the real window satisfies it. */
export interface ReloadHost {
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  location: { reload: () => void };
  sessionStorage: ReloadStorage;
}

/**
 * Vite dispatches a cancelable `vite:preloadError` on window when a lazy chunk
 * fails to load. Reload once, cancelling the throw; otherwise let the fault
 * reach the error boundary.
 */
export function installChunkReload(win: ReloadHost = window): void {
  win.addEventListener("vite:preloadError", (event) => {
    if (!shouldReloadAfterChunkError(Date.now(), win.sessionStorage)) return;
    event.preventDefault();
    win.location.reload();
  });
}
