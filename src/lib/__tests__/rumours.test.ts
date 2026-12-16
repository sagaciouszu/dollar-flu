import { describe, expect, it } from "vitest";
import {
  RUMOUR_VERIFY_DAYS,
  type RumourRecord,
  rumourFor,
  rumourOutcome,
  rumourStage,
  rumourUnresolved,
} from "@/lib/rumours";
import { draw } from "@/sim/rng";

const input = {
  seed: 42,
  patch: "US-NY-NYC-MN",
  day: 3,
  activeShare: 0.02,
  pressure: 1.5,
};

const record: RumourRecord = {
  id: "rumour:a:1",
  patch: "a",
  day: 1,
  claim: "talk",
  truth: true,
  status: "open",
};

describe("rumourFor", () => {
  it("is deterministic: the same run, patch and day raise the same rumour", () => {
    expect(rumourFor(input)).toEqual(rumourFor(input));
  });

  it("differs across seeds somewhere, so the run seed decides the talk", () => {
    const same = (seed: number) =>
      ["a", "b", "c", "d", "e"].map((patch) =>
        JSON.stringify(rumourFor({ ...input, seed, patch, day: 2 })),
      );
    const a = same(1);
    const b = same(2);
    expect(a).not.toEqual(b);
  });

  it("always raises one on very hot ground", () => {
    for (const patch of ["a", "b", "c", "d", "e", "f"]) {
      expect(rumourFor({ ...input, patch })).not.toBeNull();
    }
  });

  it("can stay silent on cold ground", () => {
    const raised = ["a", "b", "c", "d", "e", "f", "g", "h"].map((patch) =>
      rumourFor({ ...input, patch, activeShare: 0, pressure: 0 }),
    );
    expect(raised.some((entry) => entry === null)).toBe(true);
  });

  it("keeps the claim from the seeded list and the id from patch and day", () => {
    const raised = rumourFor(input);
    expect(raised?.id).toBe("rumour:US-NY-NYC-MN:3");
    expect(raised?.claim.length).toBeGreaterThan(0);
    expect(raised?.status).toBe("open");
  });

  it("makes truth more likely on hotter ground, never certain", () => {
    const seed = 7;
    let found: { patch: string; day: number } | null = null;
    for (const patch of ["a", "b", "c", "d", "e", "f"]) {
      for (let day = 0; day < 40 && !found; day++) {
        const truthRoll = draw(seed, `rumour-truth:${patch}`, day, 1);
        const chanceRoll = draw(seed, `rumour:${patch}`, day, 0);
        // Cold chance is 0.35, hot chance is 1: the same roll must be
        // raised cold and fall between the two truth chances.
        if (chanceRoll <= 0.35 && truthRoll > 0.25 && truthRoll < 0.75) {
          found = { patch, day };
        }
      }
    }
    expect(found).not.toBeNull();
    if (!found) return;
    const cold = rumourFor({ ...input, ...found, seed, activeShare: 0, pressure: 0 });
    const hot = rumourFor({ ...input, ...found, seed, activeShare: 0.01, pressure: 0 });
    expect(cold?.truth).toBe(false);
    expect(hot?.truth).toBe(true);
  });
});

describe("rumourOutcome", () => {
  it("pays a true lead and prices a false one", () => {
    expect(rumourOutcome(true, "act")).toMatchObject({
      id: "true-edge",
      trust: 0.02,
      trustTarget: "publicHealth",
      strain: -2,
    });
    expect(rumourOutcome(false, "act")).toMatchObject({
      id: "false-cost",
      trust: -0.05,
      trustTarget: "government",
      strain: 4,
    });
  });

  it("charges the hot spot when a true rumour is ignored", () => {
    expect(rumourOutcome(true, "ignore")).toMatchObject({
      id: "missed",
      trust: -0.02,
      strain: 4,
    });
    expect(rumourOutcome(false, "ignore")).toMatchObject({ id: "nothing", trust: 0, strain: 0 });
  });
});

describe("rumourStage", () => {
  it("holds an open rumour until the player answers", () => {
    expect(rumourStage(record, 1)).toBe("open");
    expect(rumourUnresolved(record)).toBe(true);
  });

  it("clears a verification on its day, for better or worse", () => {
    const verifying: RumourRecord = {
      ...record,
      status: "verifying",
      verifyDay: 1 + RUMOUR_VERIFY_DAYS,
    };
    expect(rumourStage(verifying, 1)).toBe("verifying");
    expect(rumourStage(verifying, 3)).toBe("verified-true");
    expect(rumourStage({ ...verifying, truth: false }, 3)).toBe("verified-false");
    expect(rumourUnresolved(verifying)).toBe(true);
  });

  it("closes once acted on or ignored", () => {
    const acted: RumourRecord = { ...record, status: "acted", outcome: "true-edge" };
    expect(rumourStage(acted, 9)).toBe("acted");
    expect(rumourUnresolved(acted)).toBe(false);
  });
});
