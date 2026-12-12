import { InfoTip } from "@/components/ui-hints/InfoTip";
import { nextHorizon } from "@/lib/horizon";
import { HINTS } from "@/lib/readout-hints";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const cashWord = (cash: "normal" | "hoarding" | "run"): string =>
  cash === "run" ? "RUN" : cash === "hoarding" ? "HOARD" : "NORMAL";

/**
 * The middle-width status line: at 600-1007 the right rail is hidden, so the
 * same readouts ride as one chip row under the command bar. Every chip
 * explains itself; the condition leads. Hidden below sm (the bar chip owns
 * the narrowest width) and at board (the rail owns it).
 */
export function StatusChipRow() {
  const { condition, hospitalLoad, trustGovernment, trustPublicHealth, strain, cash } =
    useSituationReadout();
  const trust = Math.min(trustGovernment, trustPublicHealth);
  const day = useSandbox((s) => s.day);
  const interventions = useSandbox((s) => s.config.interventions);
  const scheduled = useSandbox((s) => s.threads.scheduled);
  const next = nextHorizon({ day, interventions, scheduled, condition });
  const chips = [
    { key: "beds", label: "BEDS", value: percent(hospitalLoad), hint: HINTS.beds },
    { key: "trust", label: "TRUST", value: percent(trust), hint: HINTS.trust },
    { key: "strain", label: "STRAIN", value: String(Math.round(strain)), hint: HINTS.strain },
    { key: "cash", label: "CASH", value: cashWord(cash), hint: HINTS.cash },
    { key: "next", label: "NEXT", value: next ? next.days + "D" : "NONE", hint: HINTS.directives },
  ];
  return (
    <div
      data-testid="status-chip-row"
      className="status-chip-row items-center gap-3 overflow-x-auto border-b border-border/60 px-3 py-1"
    >
      <InfoTip hint={HINTS.condition} side="bottom">
        <span
          data-condition={condition.id}
          className="flex items-center gap-1 font-data text-xs uppercase tracking-widest text-foreground"
        >
          <span aria-hidden="true">{condition.glyph}</span>
          {condition.label}
        </span>
      </InfoTip>
      {chips.map((chip) => (
        <InfoTip key={chip.key} hint={chip.hint} side="bottom">
          <span className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            {chip.label} <span className="tabular-nums text-foreground">{chip.value}</span>
          </span>
        </InfoTip>
      ))}
    </div>
  );
}
