import { describe, expect, it } from "vitest";
import { eventArcFor } from "@/components/map/event-arc";
import type { EventRecord } from "@/sim/types";

const event = (patch?: string, severity: EventRecord["severity"] = "warning"): EventRecord => ({
  id: "e1",
  day: 3,
  level: 2,
  patch,
  title: "A transmission",
  body: "Body",
  severity,
});

describe("eventArcFor", () => {
  it("has no arc when nothing is open", () => {
    expect(eventArcFor(null, "US-NY-NYC-MN")).toBeNull();
  });

  it("has no arc for an aggregate event with no patch", () => {
    expect(eventArcFor(event(), "US-NY-NYC-MN")).toBeNull();
  });

  it("runs from the outbreak origin to the open event's patch", () => {
    expect(eventArcFor(event("US-NY-NYC-BX", "danger"), "US-NY-NYC-MN")).toEqual({
      from: "US-NY-NYC-MN",
      to: "US-NY-NYC-BX",
      severity: "danger",
    });
  });
});
