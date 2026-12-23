import { describe, expect, it } from "vitest";
import { firstIntro } from "@/lib/advisor";

const none = new Set<string>();

describe("firstIntro", () => {
  it("stays silent while strain is at its default", () => {
    expect(firstIntro({ strain: 0 }, none)).toBeNull();
  });
  it("introduces strain once it is real", () => {
    expect(firstIntro({ strain: 12 }, none)?.id).toBe("strain");
  });
  it("never repeats", () => {
    expect(firstIntro({ strain: 40 }, new Set(["strain"]))).toBeNull();
  });
});
