import { beforeEach, describe, expect, it } from "vitest";
import {
  clearTelemetry,
  dumpTelemetry,
  recordTelemetry,
  summarizeTelemetry,
} from "@/lib/telemetry";

beforeEach(() => {
  clearTelemetry();
  window.localStorage.setItem("dollar-flu:telemetry", "[]");
});

describe("telemetry", () => {
  it("records events with a timestamp and keeps them across a dump", () => {
    recordTelemetry("day", { day: 3 }, 1000);
    recordTelemetry("resolution", { kind: "order", id: "close-schools" }, 2000);
    const entries = dumpTelemetry();
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ kind: "day", t: 1000, detail: { day: 3 } });
  });

  it("summarises a run: spans, decisions, orders, holds and dwell", () => {
    recordTelemetry("day", { day: 1 }, 0);
    recordTelemetry("arrival", { id: "e1" }, 5000);
    recordTelemetry("dossier-open", { id: "e1" }, 8000);
    recordTelemetry("resolution", { kind: "order", id: "close-schools" }, 20000);
    recordTelemetry("day", { day: 2 }, 30000);
    recordTelemetry("arrival", { id: "e2" }, 40000);
    recordTelemetry("dossier-open", { id: "e2" }, 45000);
    recordTelemetry("resolution", { kind: "hold", id: "e2" }, 90000);
    recordTelemetry("run-end", { reason: "horizon" }, 120000);
    const s = summarizeTelemetry();
    expect(s.days).toBe(2);
    expect(s.arrivals).toBe(2);
    expect(s.decisions).toBe(2);
    expect(s.orders).toEqual({ "close-schools": 1 });
    expect(s.holds).toBe(1);
    expect(s.runMinutes).toBeCloseTo(2, 1);
    // Dwell from open to resolution: 12s and 45s.
    expect(s.meanDecisionSeconds).toBe(28.5);
    expect(s.endReason).toBe("horizon");
  });

  it("reads nothing when the layer never recorded", () => {
    expect(dumpTelemetry()).toEqual([]);
    expect(summarizeTelemetry().decisions).toBe(0);
  });
});
