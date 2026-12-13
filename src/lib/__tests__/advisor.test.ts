import { describe, expect, it } from "vitest";
import { firstIntro } from "@/lib/advisor";

const none = new Set<string>();

describe("firstIntro", () => {
  it("stays silent while every system is at its default", () => {
    expect(firstIntro({ strain: 0, cash: "normal" }, none)).toBeNull();
  });
  it("introduces strain before cash when both are new", () => {
    expect(firstIntro({ strain: 12, cash: "run" }, none)?.id).toBe("strain");
  });
  it("introduces cash once strain has spoken", () => {
    expect(firstIntro({ strain: 12, cash: "hoarding" }, new Set(["strain"]))?.id).toBe("cash");
  });
  it("never repeats", () => {
    expect(firstIntro({ strain: 40, cash: "run" }, new Set(["strain", "cash"]))).toBeNull();
  });
});
