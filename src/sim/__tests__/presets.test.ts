import { PRESET_HINTS, PRESET_LABELS } from "@/lib/labels";
import { PRESETS } from "@/sim/presets";

describe("archetype presets", () => {
  it("voluntary: no interventions, panic on, high trust, containment story", () => {
    const preset = PRESETS.voluntary;
    expect(preset.interventions).toEqual([]);
    expect(preset.panicBehavior).toBe(true);
    expect(preset.trust).toBe(0.7);
    expect(preset.story).toBe("containment");
  });

  it("cordon: hard lockdown at day 0, low trust, aggressive auto-response, canon story", () => {
    const preset = PRESETS.cordon;
    expect(preset.interventions).toEqual([{ kind: "lockdown", startDay: 0, strength: 1 }]);
    expect(preset.trust).toBe(0.4);
    expect(preset.autoResponse).toBe("aggressive");
    expect(preset.story).toBe("canon");
  });

  it("border-only: international travel cut only, canon story", () => {
    const preset = PRESETS["border-only"];
    expect(preset.interventions).toEqual([{ kind: "travelIntl", startDay: 0, strength: 1 }]);
    expect(preset.story).toBe("canon");
  });

  it("gives each archetype a label and a one-line briefing", () => {
    for (const id of ["voluntary", "cordon", "border-only"] as const) {
      expect(PRESET_LABELS[id].length).toBeGreaterThan(0);
      expect(PRESET_HINTS[id].length).toBeGreaterThan(0);
      expect(PRESET_HINTS[id]).not.toContain("\n");
    }
  });
});
