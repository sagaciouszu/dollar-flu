import { OPTIONS } from "@/components/sandbox/ComparePanel";
import { PRESET_ORDER } from "@/components/sandbox/OutbreakPanel";
import { PRESET_HINTS, PRESET_LABELS } from "@/lib/labels";
import { PRESETS, type PresetId } from "@/sim/presets";

describe("archetype presets", () => {
  it("voluntary: no interventions, panic on, high trust, containment story", () => {
    const preset = PRESETS.voluntary;
    expect(preset.interventions).toEqual([]);
    expect(preset.panicBehavior).toBe(true);
    expect(preset.trustGovernment).toBe(0.6);
    expect(preset.trustPublicHealth).toBe(0.55);
    expect(preset.story).toBe("containment");
  });

  it("cordon: hard lockdown at day 0, low trust, aggressive auto-response, canon story", () => {
    const preset = PRESETS.cordon;
    expect(preset.interventions).toEqual([{ kind: "lockdown", startDay: 0, strength: 1 }]);
    expect(preset.trustGovernment).toBe(0.22);
    expect(preset.trustPublicHealth).toBe(0.38);
    expect(preset.autoResponse).toBe("aggressive");
    expect(preset.story).toBe("canon");
  });

  it("border-only: international travel cut only, canon story", () => {
    const preset = PRESETS["border-only"];
    expect(preset.interventions).toEqual([{ kind: "travelIntl", startDay: 0, strength: 1 }]);
    expect(preset.story).toBe("canon");
  });

  it("does not run an auto-response ladder on the measure-free archetypes", () => {
    expect(PRESETS.voluntary.autoResponse).toBe("off");
    expect(PRESETS["border-only"].autoResponse).toBe("off");
  });

  it("exposes every preset in both pickers", () => {
    const ids = Object.keys(PRESETS) as PresetId[];
    for (const id of ids) {
      expect(PRESET_ORDER).toContain(id);
      expect(OPTIONS.map((option) => option.id)).toContain(id);
    }
  });

  it("gives each archetype a label and a one-line briefing", () => {
    for (const id of ["voluntary", "cordon", "border-only"] as const) {
      expect(PRESET_LABELS[id].length).toBeGreaterThan(0);
      expect(PRESET_HINTS[id].length).toBeGreaterThan(0);
      expect(PRESET_HINTS[id]).not.toContain("\n");
    }
  });
});
