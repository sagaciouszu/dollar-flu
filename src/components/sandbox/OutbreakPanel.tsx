import { SettingRow } from "@/components/sandbox/SettingRow";
import { ChoiceControl, SegmentedBool, TickSlider } from "@/components/shd/kit";
import { CONFIG_HINTS, PARAM_HINTS, PRESET_HINTS, PRESET_LABELS } from "@/lib/labels";
import type { PresetId } from "@/sim/presets";
import type { DiseaseParams } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

export const PRESET_ORDER: PresetId[] = [
  "extrapolated",
  "canon",
  "smallpox-realistic",
  "mild",
  "no-response",
  "aggressive",
  "voluntary",
  "cordon",
  "border-only",
];

interface ParamControl {
  key: keyof DiseaseParams;
  label: string;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

const CONTROLS: ParamControl[] = [
  { key: "r0", label: "R0", min: 0.5, max: 12, step: 0.1, format: (v) => v.toFixed(1) },
  { key: "cfr", label: "Case fatality", min: 0, max: 0.95, step: 0.01, format: percent },
  { key: "incubationDays", label: "Incubation (days)", min: 2, max: 21, step: 0.5 },
  { key: "infectiousDays", label: "Infectious (days)", min: 2, max: 21, step: 0.5 },
  { key: "hospFraction", label: "Hospitalized share", min: 0, max: 1, step: 0.01, format: percent },
  { key: "hospDays", label: "Hospital stay (days)", min: 2, max: 30, step: 0.5 },
  {
    key: "cfrOverwhelmed",
    label: "CFR when overwhelmed",
    min: 0,
    max: 0.95,
    step: 0.01,
    format: percent,
  },
  { key: "capacityPer100k", label: "Hospital beds / 100k", min: 10, max: 1000, step: 10 },
  {
    key: "initialImmuneFraction",
    label: "Initial immunity",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent,
  },
  {
    key: "presymptomaticInfectiousness",
    label: "Pre-symptomatic spread",
    min: 0,
    max: 1,
    step: 0.05,
    format: percent,
  },
  {
    key: "vaccineEfficacy",
    label: "Vaccine efficacy",
    min: 0,
    max: 1,
    step: 0.01,
    format: percent,
  },
];

/** Runtime defaults for the optional params, shown until the user moves a slider. */
const PARAM_DEFAULTS: Partial<Record<keyof DiseaseParams, number>> = {
  initialImmuneFraction: 0,
  presymptomaticInfectiousness: 0,
  vaccineEfficacy: 1,
};

const BOROUGHS = [
  { id: "US-NY-NYC-MN", label: "Manhattan" },
  { id: "US-NY-NYC-BX", label: "Bronx" },
  { id: "US-NY-NYC-BK", label: "Brooklyn" },
  { id: "US-NY-NYC-QN", label: "Queens" },
  { id: "US-NY-NYC-SI", label: "Staten Island" },
];

export function OutbreakPanel() {
  const config = useSandbox((s) => s.config);
  const presetId = useSandbox((s) => s.presetId);
  const params = config.params;
  const setParam = useSandbox((s) => s.setParam);
  const updateConfig = useSandbox((s) => s.updateConfig);
  const applyPreset = useSandbox((s) => s.applyPreset);

  return (
    <div className="flex flex-col gap-3">
      <SettingRow
        label="Outbreak preset"
        hint={presetId ? PRESET_HINTS[presetId] : "Custom parameter mix - not one of the presets."}
      >
        <ChoiceControl
          aria-label="Outbreak preset"
          className="w-52"
          value={presetId ?? "custom"}
          options={[
            ...PRESET_ORDER.map((id) => ({ value: id, label: PRESET_LABELS[id] })),
            { value: "custom", label: "Custom parameters" },
          ]}
          onChange={(value) => {
            if (value !== "custom") applyPreset(value as PresetId);
          }}
        />
      </SettingRow>

      <div className="flex flex-col">
        {CONTROLS.map((control) => {
          const value =
            (params[control.key] as number | undefined) ?? PARAM_DEFAULTS[control.key] ?? 0;
          return (
            <SettingRow key={control.key} label={control.label} hint={PARAM_HINTS[control.key]}>
              <TickSlider
                className="w-44"
                aria-label={control.label}
                value={value}
                min={control.min}
                max={control.max}
                step={control.step}
                format={control.format}
                onCommit={(next) => setParam(control.key, next)}
              />
            </SettingRow>
          );
        })}
      </div>

      <SettingRow label="Initial infections" hint={CONFIG_HINTS.initialInfections}>
        <TickSlider
          className="w-44"
          aria-label="Initial infections"
          value={config.initialInfections}
          min={10}
          max={5000}
          step={10}
          onCommit={(value) => updateConfig({ initialInfections: value })}
        />
      </SettingRow>

      <SettingRow label="Response lag (days)" hint={CONFIG_HINTS.responseLagDays}>
        <TickSlider
          className="w-44"
          aria-label="Response lag"
          value={config.responseLagDays}
          min={0}
          max={30}
          step={1}
          onCommit={(value) => updateConfig({ responseLagDays: value })}
        />
      </SettingRow>

      <SettingRow label="Seed location" hint={CONFIG_HINTS.seedLocation}>
        <ChoiceControl
          aria-label="Seed location"
          className="w-44"
          value={config.seedLocation ?? "ALL"}
          options={[
            { value: "ALL", label: "Across NYC" },
            ...BOROUGHS.map((borough) => ({ value: borough.id, label: borough.label })),
          ]}
          onChange={(value) => updateConfig({ seedLocation: value === "ALL" ? null : value })}
        />
      </SettingRow>

      <SettingRow label="Panic behavior" hint={CONFIG_HINTS.panicBehavior}>
        <SegmentedBool
          aria-label="Panic behavior"
          value={config.panicBehavior}
          onChange={(value) => updateConfig({ panicBehavior: value })}
        />
      </SettingRow>

      <p className="text-xs text-muted-foreground">
        Changing a parameter restarts the run from day 0.
      </p>
    </div>
  );
}
