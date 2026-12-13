import { describe, expect, it } from "vitest";
import { cashCue } from "@/components/map/MapChrome";

describe("cashCue", () => {
  it("stays silent while money is normal", () => {
    expect(cashCue("normal")).toBeNull();
  });
  it("warns on hoarding and turns critical on a run", () => {
    expect(cashCue("hoarding")).toEqual({ status: "alert", label: "CASH: HOARDING" });
    expect(cashCue("run")).toEqual({ status: "critical", label: "CASH: RUN" });
  });
});
