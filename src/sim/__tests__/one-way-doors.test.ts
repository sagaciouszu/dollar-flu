import { describe, expect, it } from "vitest";
import { applyIntervention } from "@/lib/interventions";
import { DIRECTIVES, directiveCost } from "@/sim/directives";
import { combinedModifier } from "@/sim/interventions";
import { MODIFIER_STRENGTHS } from "@/sim/model/measures";
import { PRESETS } from "@/sim/presets";
import { PERMANENT_KINDS } from "@/store/sandbox";

/**
 * The one-way doors: every order that can never be lifted. The mandate lesson
 * was an order whose copy promised protection it never delivered, so each
 * door is checked against what it measurably does.
 */
const doors = Object.values(DIRECTIVES).filter((directive) =>
  PERMANENT_KINDS.has(directive.intervention.kind),
);

describe("one-way doors", () => {
  it("exist and each says it is irreversible", () => {
    expect(doors.length).toBeGreaterThanOrEqual(2);
    for (const door of doors) {
      expect(door.description.toLowerCase(), door.id).toMatch(
        /cannot be undone|permanent|never be lifted|cannot be lifted/,
      );
    }
  });

  it("each applies exactly the contact effect its measure defines, never a hidden one", () => {
    for (const door of doors) {
      // The contact channel: this test pins each measure's contact effect.
      const base = {
        ...PRESETS.extrapolated,
        interventions: [],
        vaccineChannel: "contact" as const,
      };
      expect(combinedModifier(base, 10)).toBe(1);
      const applied = applyIntervention(
        base,
        door.intervention.kind,
        10,
        door.intervention.strength,
        undefined,
        door.severity,
      );
      const after = combinedModifier(applied, 10);
      if (MODIFIER_STRENGTHS[door.intervention.kind] > 0) {
        expect(after, door.id).toBeLessThan(1);
      } else {
        expect(after, door.id).toBe(1);
      }
    }
  });

  it("each charges a real price in trust or strain", () => {
    for (const door of doors) {
      const cost = directiveCost(door);
      expect((cost.trust ?? 0) !== 0 || (cost.strain ?? 0) > 0, door.id).toBe(true);
    }
  });
});
