import { Badge } from "@/components/reui/badge";
import { SettingRow } from "@/components/sandbox/SettingRow";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CommitSlider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { InfoTip } from "@/components/ui-hints/InfoTip";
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

  return (
    <div className="flex flex-col gap-3">
      <SettingRow label="Agency response">
        <Select
          items={[
            { value: "off", label: "Off - manual only" },
            { value: "standard", label: "Standard ladder" },
            { value: "aggressive", label: "Aggressive ladder" },
          ]}
          value={config.autoResponse}
          onValueChange={(value) => setAuto(value as AutoResponse)}
        >
          <SelectTrigger size="sm" aria-label="Agency response mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="off">Off - manual only</SelectItem>
            <SelectItem value="standard">Standard ladder</SelectItem>
            <SelectItem value="aggressive">Aggressive ladder</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>

      <SettingRow label={<InfoTip hint={CONFIG_HINTS.adherenceDecay}>Adherence decay</InfoTip>}>
        <Button
          size="xs"
          variant={adherenceDecay ? "default" : "outline"}
          aria-pressed={adherenceDecay}
          onClick={() => updateConfig({ adherenceDecay: !adherenceDecay })}
        >
          {adherenceDecay ? "On" : "Off"}
        </Button>
      </SettingRow>

      <SettingRow
        label={<InfoTip hint={CONFIG_HINTS.trust}>Public trust</InfoTip>}
        value={`${Math.round(trust * 100)}%`}
      >
        <CommitSlider
          className="w-32"
          aria-label="Public trust"
          value={[trust]}
          min={0}
          max={1}
          step={0.05}
          onCommit={(value) =>
            updateConfig({ trust: value, trustGovernment: value, trustPublicHealth: value })
          }
        />
      </SettingRow>

      <div className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Measures</span>
        <div className="flex flex-wrap gap-1">
          {KINDS.map((kind) => {
            const active = config.interventions.some(
              (item) =>
                item.kind === kind &&
                item.startDay <= day &&
                (item.endDay === undefined || day < item.endDay),
            );
            const delta = attribution.find((item) => item.kind === kind);
            return (
              <Tooltip key={kind}>
                <TooltipTrigger
                  render={
                    <Button
                      size="xs"
                      variant={active ? "default" : "outline"}
                      aria-pressed={active}
                      onClick={() => toggle(kind)}
                    />
                  }
                >
                  {INTERVENTION_LABELS[kind]}
                  {delta && (
                    <span className="font-data tabular-nums">{delta.deltaRt.toFixed(2)}</span>
                  )}
                </TooltipTrigger>
                <TooltipContent className="max-w-64 text-pretty leading-snug">
                  {INTERVENTION_HINTS[kind]}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>

      {config.interventions.some(
        (entry) => entry.startDay <= day && (entry.endDay === undefined || day < entry.endDay),
      ) && (
        <div className="flex flex-col gap-2">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">Strength</span>
          {config.interventions
            .filter(
              (entry) =>
                entry.startDay <= day && (entry.endDay === undefined || day < entry.endDay),
            )
            .map((entry) => (
              <SettingRow
                key={entry.kind}
                label={INTERVENTION_LABELS[entry.kind]}
                value={`${Math.round(entry.strength * 100)}%`}
              >
                <CommitSlider
                  className="w-32"
                  aria-label={`${INTERVENTION_LABELS[entry.kind]} strength`}
                  value={[entry.strength]}
                  min={0}
                  max={1}
                  step={0.05}
                  onCommit={(value) => setStrength(entry.kind, value)}
                />
              </SettingRow>
            ))}
        </div>
      )}

      {attribution.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            Rt contribution
          </span>
          <div className="flex flex-wrap gap-1">
            {attribution.map((entry) => (
              <Badge
                key={entry.kind}
                variant={entry.deltaRt < 0 ? "success-light" : "warning-light"}
              >
                {INTERVENTION_LABELS[entry.kind]} {entry.deltaRt.toFixed(2)}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Measures take effect from the day they are toggled. Attribution is the ΔRt when each active
        measure is removed.
      </p>
    </div>
  );
}
