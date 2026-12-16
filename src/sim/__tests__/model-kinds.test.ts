import { decodeShareCode, encodeShareCode, scenarioFromConfig } from "@/lib/scenario";
import { DIRECTIVES } from "@/sim/directives";
import { combinedModifier } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
import { PRESETS } from "@/sim/presets";
import type { DirectiveId } from "@/sim/types";

describe("new measure kinds", () => {
  it("registers the four kinds with rungs", () => {
    for (const kind of ["gatheringLimit", "lockdown", "curfew", "travelQuarantine"] as const) {
      expect(MEASURES[kind]).toBeDefined();
      expect(MEASURES[kind].rungs?.length).toBeGreaterThan(0);
    }
  });

  it("exposes a directive for each offered measure kind", () => {
    const kinds = Object.values(DIRECTIVES).map((d) => d.intervention.kind);
    for (const kind of ["gatheringLimit", "lockdown", "curfew"] as const)
      expect(kinds).toContain(kind);
  });

  it("reduces contacts when a lockdown is applied", () => {
    const config = {
      ...PRESETS.extrapolated,
      interventions: [{ kind: "lockdown" as const, startDay: 0, strength: 1 }],
    };
    expect(combinedModifier(config, 1)).toBeLessThan(combinedModifier(PRESETS.extrapolated, 1));
  });

  it("sets each ceiling at its strongest rung effect", () => {
    expect(MEASURES.gatheringLimit.contactAtFull).toBe(0.42);
    expect(MEASURES.lockdown.contactAtFull).toBe(0.55);
    expect(MEASURES.curfew.contactAtFull).toBe(0.08);
    expect(MEASURES.travelQuarantine.contactAtFull).toBe(0);
    expect(MEASURES.travelQuarantine.travelAtFull).toBe(0.8);
  });

  it("reproduces each rung effect as strength times the ceiling", () => {
    const effects: Record<string, number[]> = {
      gatheringLimit: [0.23, 0.34, 0.42],
      lockdown: [0.13, 0.45, 0.55],
      curfew: [0.08],
    };
    for (const [kind, expected] of Object.entries(effects)) {
      const def = MEASURES[kind as keyof typeof MEASURES];
      expect(def.rungs?.map((rung) => rung.strength * def.contactAtFull)).toEqual(
        expected.map((effect) => expect.closeTo(effect, 10)),
      );
    }
    const quarantine = MEASURES.travelQuarantine;
    expect(quarantine.rungs?.map((rung) => rung.strength * (quarantine.travelAtFull ?? 0))).toEqual(
      [expect.closeTo(0.8, 10)],
    );
  });

  it("gives every rung evidence provenance", () => {
    for (const kind of ["gatheringLimit", "lockdown", "curfew", "travelQuarantine"] as const) {
      for (const rung of MEASURES[kind].rungs ?? []) {
        expect(rung.evidence.source.length).toBeGreaterThan(0);
        expect(rung.label.length).toBeGreaterThan(0);
      }
    }
  });

  it("round-trips the new kinds and directives through a v1 share code", () => {
    const config = {
      ...PRESETS.extrapolated,
      interventions: [
        { kind: "gatheringLimit" as const, startDay: 1, strength: 0.5 },
        { kind: "lockdown" as const, startDay: 2, strength: 0.5 },
        { kind: "curfew" as const, startDay: 3, strength: 0.5 },
        { kind: "travelQuarantine" as const, startDay: 4, strength: 0.5 },
      ],
      script: [
        {
          id: "x",
          day: 1,
          level: 0 as const,
          title: "T",
          body: "B",
          severity: "info" as const,
          actions: ["limit-gatherings", "order-lockdown", "impose-curfew"] as DirectiveId[],
        },
      ],
    };
    const scenario = scenarioFromConfig("new-kinds", config);
    expect(decodeShareCode(encodeShareCode(scenario))).toMatchObject(scenario);
  });

  it("round-trips the Dark Zone order through a share code", () => {
    const config = {
      ...PRESETS.extrapolated,
      interventions: [{ kind: "darkZone" as const, startDay: 0, strength: 1 }],
      script: [
        {
          id: "dark-zone",
          day: 30,
          level: 2 as const,
          title: "The line",
          body: "Sealed.",
          severity: "danger" as const,
          actions: ["declare-dark-zone"] as DirectiveId[],
        },
      ],
    };
    const scenario = scenarioFromConfig("dark-zone", config);
    expect(decodeShareCode(encodeShareCode(scenario))).toMatchObject(scenario);
  });

  it("maps each directive to its headline rung effect exactly", () => {
    const headlines: Array<[string, string, number]> = [
      ["limit-gatherings", "gatheringLimit", 0.42],
      ["order-lockdown", "lockdown", 0.55],
      ["impose-curfew", "curfew", 0.08],
    ];
    for (const [id, kind, effect] of headlines) {
      const directive = DIRECTIVES[id as keyof typeof DIRECTIVES];
      expect(directive).toBeDefined();
      expect(directive.intervention.kind).toBe(kind);
      const def = MEASURES[kind as keyof typeof MEASURES];
      const ceiling = kind === "travelQuarantine" ? (def.travelAtFull ?? 0) : def.contactAtFull;
      expect(directive.intervention.strength * ceiling).toBeCloseTo(effect, 10);
    }
  });
});
