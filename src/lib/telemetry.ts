/**
 * Playtest instrumentation. Records what a run did and what went wrong with
 * it, in one ring buffer that survives a reload and is readable afterwards
 * from the console (window.__telemetry) or storage. Dev builds only: a
 * production build records nothing.
 */
export type TelemetryKind =
  | "day"
  | "arrival"
  | "dossier-open"
  | "dossier-close"
  | "resolution"
  | "run-end"
  | "error"
  | "rejection"
  | "webgl-lost"
  | "webgl-restored"
  | "perf";

export interface TelemetryEntry {
  kind: TelemetryKind;
  t: number;
  detail: Record<string, unknown>;
}

const KEY = "dollar-flu:telemetry";
const LIMIT = 2000;
let buffer: TelemetryEntry[] | null = null;

function read(): TelemetryEntry[] {
  if (buffer) return buffer;
  if (typeof window === "undefined") {
    buffer = [];
    return buffer;
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    buffer = Array.isArray(parsed) ? (parsed as TelemetryEntry[]) : [];
  } catch {
    buffer = [];
  }
  return buffer;
}

function persist(entries: TelemetryEntry[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    return;
  }
}

/** True in a dev build with a window: the playtest server, never the deployed site. */
export function telemetryEnabled(): boolean {
  return typeof window !== "undefined" && import.meta.env.DEV;
}

export function recordTelemetry(
  kind: TelemetryKind,
  detail: Record<string, unknown> = {},
  t = Date.now(),
): void {
  const entries = read();
  entries.push({ kind, t, detail });
  while (entries.length > LIMIT) entries.shift();
  persist(entries);
}

export function dumpTelemetry(): TelemetryEntry[] {
  return [...read()];
}

export function clearTelemetry(): void {
  buffer = [];
  persist([]);
}

export interface TelemetrySummary {
  days: number;
  arrivals: number;
  decisions: number;
  orders: Record<string, number>;
  holds: number;
  runMinutes: number;
  meanDecisionSeconds: number;
  endReason: string | null;
  errors: number;
}

export function summarizeTelemetry(entries: TelemetryEntry[] = read()): TelemetrySummary {
  const first = entries[0]?.t ?? 0;
  const last = entries[entries.length - 1]?.t ?? 0;
  const orders: Record<string, number> = {};
  const opens: number[] = [];
  const dwell: number[] = [];
  let days = 0;
  let arrivals = 0;
  let decisions = 0;
  let holds = 0;
  let errors = 0;
  let endReason: string | null = null;
  for (const entry of entries) {
    if (entry.kind === "day") days = Math.max(days, Number(entry.detail.day ?? 0));
    else if (entry.kind === "arrival") arrivals += 1;
    else if (entry.kind === "dossier-open") opens.push(entry.t);
    else if (entry.kind === "resolution") {
      decisions += 1;
      if (entry.detail.kind === "hold") holds += 1;
      else {
        const id = String(entry.detail.id ?? "unknown");
        orders[id] = (orders[id] ?? 0) + 1;
      }
      const opened = opens.shift();
      if (opened !== undefined) dwell.push((entry.t - opened) / 1000);
    } else if (entry.kind === "run-end") endReason = String(entry.detail.reason ?? "");
    else if (entry.kind === "error" || entry.kind === "rejection") errors += 1;
  }
  return {
    days,
    arrivals,
    decisions,
    orders,
    holds,
    runMinutes: Math.round((last - first) / 600) / 100,
    meanDecisionSeconds: dwell.length
      ? Math.round((dwell.reduce((a, b) => a + b, 0) / dwell.length) * 10) / 10
      : 0,
    endReason,
    errors,
  };
}
