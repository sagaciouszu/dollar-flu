/**
 * Dev-only Pixi diagnostics. Entries go to a capped ring buffer persisted in
 * localStorage, so a reload or a lost tab does not erase them, and the console
 * can read or clear them with window.__pixiDebug() / __clearPixiDebug().
 */
export interface PixiDebugEntry {
  at: number;
  kind: string;
  detail?: Record<string, unknown>;
}

const KEY = "dollar-flu:pixi-debug";
const LIMIT = 400;

function read(): PixiDebugEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as PixiDebugEntry[]) : [];
  } catch {
    return [];
  }
}

/** Record one diagnostic. A storage failure never reaches the map. */
export function pixiDebug(kind: string, detail?: Record<string, unknown>): void {
  if (!import.meta.env.DEV) return;
  const entries = read();
  entries.push({ at: Date.now(), kind, detail });
  while (entries.length > LIMIT) entries.shift();
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // Quota or private mode: diagnostics are optional.
  }
}

export function dumpPixiDebug(): PixiDebugEntry[] {
  return read();
}

export function clearPixiDebug(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

if (import.meta.env.DEV && typeof window !== "undefined") {
  Object.assign(window, { __pixiDebug: dumpPixiDebug, __clearPixiDebug: clearPixiDebug });
}
