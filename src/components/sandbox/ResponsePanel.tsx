import { SettingRow } from "@/components/sandbox/SettingRow";
import { ChoiceControl, SegmentedBool, StatLine, TickSlider } from "@/components/shd/kit";
import { CONFIG_HINTS, INTERVENTION_HINTS, INTERVENTION_LABELS } from "@/lib/labels";
import { resolveTrust } from "@/sim/resources";
import type { AutoResponse, InterventionKind } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const KINDS: InterventionKind[] = [
  "isolation",
  "ringVax",
  "massVax",
  "schoolClosure",
  "workplace",
  "masking",
  "gatheringLimit",
  "lockdown",
  "curfew",
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
  "surge",
  "bankHoliday",
  "depositGuarantee",
];

export function ResponsePanel() {
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const toggle = useSandbox((s) => s.toggleIntervention);
  const setAuto = useSandbox((s) => s.setAutoResponse);
  const setStrength = useSandbox((s) => s.setInterventionStrength);
  const updateConfig = useSandbox((s) => s.updateConfig);
  const engine = useSandbox((s) => s.engine);
  const attribution = engine.attribution();
  const adherenceDecay = config.adherenceDecay !== false;
  const trust = resolveTrust(config, "contact");
  const isActive = (kind: InterventionKind) =>
    config.interventions.some(
      (item) =>
        item.kind === kind &&
        item.startDay <= day &&
        (item.endDay === undefined || day < item.endDay),
    );
  const activeEntries = config.interventions.filter(
    (entry) => entry.startDay <= day && (entry.endDay === undefined || day < entry.endDay),
  );

  return (
    <div className="flex flex-col gap-3">
      <SettingRow label="Agency response">
        <ChoiceControl
          aria-label="Agency response mode"
          className="w-48"
          value={config.autoResponse}
          options={[
            { value: "off", label: "Off - manual only" },
            { value: "standard", label: "Standard ladder" },
            { value: "aggressive", label: "Aggressive ladder" },
          ]}
          onChange={(value) => setAuto(value as AutoResponse)}
        />
      </SettingRow>

      <SettingRow label="Adherence decay" hint={CONFIG_HINTS.adherenceDecay}>
        <SegmentedBool
          aria-label="Adherence decay"
          value={adherenceDecay}
          onChange={(value) => updateConfig({ adherenceDecay: value })}
        />
      </SettingRow>

      <SettingRow label="Public trust" hint={CONFIG_HINTS.trust}>
        <TickSlider
          className="w-44"
          aria-label="Public trust"
          value={trust}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onCommit={(value) =>
            updateConfig({ trust: value, trustGovernment: value, trustPublicHealth: value })
          }
        />
      </SettingRow>

      <div className="flex flex-col gap-1">
        <span className="hud-meta">Measures</span>
        <div className="flex flex-col">
          {KINDS.map((kind) => {
            const delta = attribution.find((item) => item.kind === kind);
            return (
              <SettingRow
                key={kind}
                label={INTERVENTION_LABELS[kind]}
                hint={INTERVENTION_HINTS[kind]}
              >
                {delta && (
                  <span className="font-data text-xs tabular-nums text-muted-foreground">
                    {delta.deltaRt.toFixed(2)}
                  </span>
                )}
                <SegmentedBool
                  aria-label={INTERVENTION_LABELS[kind]}
                  value={isActive(kind)}
                  onChange={(value) => {
                    if (value !== isActive(kind)) toggle(kind);
                  }}
                />
              </SettingRow>
            );
          })}
        </div>
      </div>

      {activeEntries.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="hud-meta">Strength</span>
          <div className="flex flex-col">
            {activeEntries.map((entry) => (
              <SettingRow key={entry.kind} label={INTERVENTION_LABELS[entry.kind]}>
                <TickSlider
                  className="w-44"
                  aria-label={`${INTERVENTION_LABELS[entry.kind]} strength`}
                  value={entry.strength}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(value) => `${Math.round(value * 100)}%`}
                  onCommit={(value) => setStrength(entry.kind, value)}
                />
              </SettingRow>
            ))}
          </div>
        </div>
      )}

      {attribution.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="hud-meta">Rt contribution</span>
          {attribution.map((entry) => (
            <StatLine
              key={entry.kind}
              label={INTERVENTION_LABELS[entry.kind]}
              value={entry.deltaRt.toFixed(2)}
              tone={entry.deltaRt < 0 ? "success" : "warning"}
            />
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Measures take effect from the day they are toggled. Attribution is the ΔRt when each active
        measure is removed.
      </p>
    </div>
  );
}
