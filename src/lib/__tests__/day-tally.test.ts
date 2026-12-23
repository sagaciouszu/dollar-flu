import { describe, expect, it } from "vitest";
import { dayTally } from "@/lib/day-tally";
import type { SandboxState } from "@/store/sandbox";

const source = (over: Record<string, unknown>) =>
  ({
    events: [],
    resolutions: [],
    threads: { promises: [], scheduled: [], returns: [] },
    lastStep: null,
    level: 4,
    ...over,
  }) as unknown as SandboxState;

describe("dayTally", () => {
  it("counts only the day's visible beats and its orders", () => {
    const t = dayTally(
      2,
      source({
        events: [
          { id: "a", day: 2, level: 2, title: "A", body: "", severity: "info" },
          { id: "b", day: 2, level: 5, title: "B", body: "", severity: "info" },
          { id: "c", day: 1, level: 2, title: "C", body: "", severity: "info" },
        ],
        resolutions: [
          { eventId: "a", day: 2, kind: "hold", label: "HOLD" },
          { eventId: "c", day: 1, kind: "hold", label: "OLD" },
        ],
      }),
    );
    expect(t.beats).toBe(1);
    expect(t.orders).toBe(1);
    expect(t.wire.map((row) => [row.kind, row.text])).toEqual([
      ["incoming", "INCOMING · A"],
      ["order", "ORDER HELD · HOLD"],
    ]);
  });

  it("names a promise opened that day, not one already carried", () => {
    const t = dayTally(
      3,
      source({
        threads: {
          promises: [
            { id: "p", title: "PACT", openedDay: 3 },
            { id: "q", title: "OLD", openedDay: 2 },
          ],
          scheduled: [],
          returns: [],
        },
      }),
    );
    const opened = t.wire.filter((row) => row.kind === "promise");
    expect(opened.map((row) => row.text)).toEqual(["PROMISE OPENED · PACT"]);
  });

  it("counts promises still ahead and every open event", () => {
    const t = dayTally(
      3,
      source({
        events: [{ id: "a", day: 1, level: 1, title: "A", body: "", severity: "info" }],
        threads: { promises: [{ id: "p" }], scheduled: [{ dueDay: 5 }], returns: [] },
      }),
    );
    expect(t.promises).toBe(2);
    expect(t.open).toBe(1);
  });

  it("is all zeroes on day 0 with nothing filed", () => {
    const t = dayTally(0, source({}));
    expect([t.beats, t.orders, t.returns, t.promises, t.open]).toEqual([0, 0, 0, 0, 0]);
    expect(t.wire).toEqual([]);
  });
});
