import { InfoTip } from "@/components/ui-hints/InfoTip";
import { HINTS } from "@/lib/readout-hints";
import { type ResourceConcept, ResourceGlyph } from "@/lib/resource-glyphs";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";
import { HorizonInstrument } from "./HorizonInstrument";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const cashWord = (cash: "normal" | "hoarding" | "run"): string =>
  cash === "run" ? "BANK RUN" : cash === "hoarding" ? "HOARDING" : "NORMAL";

/**
 * The status line below board width: the right rail is hidden, so the same
 * readouts ride as one chip row under the command bar. At 320 only the run's
 * pending work shows - queue and promises - because the bar chip owns the
 * condition and the tape owns the horizon; from 600 every resource chip
 * returns. Every chip explains itself.
 */
export function StatusChipRow() {
  const { condition, hospitalLoad, trustGovernment, trustPublicHealth, strain, cash } =
    useSituationReadout();
  const queued = useSandbox((s) => s.arrivalQueue.length);
  const promises = useSandbox((s) => s.threads.promises.length);
  const trust = Math.min(trustGovernment, trustPublicHealth);
  const chips: {
    key: string;
    label: string;
    value: string;
    hint: string;
    wide: boolean;
    concept?: ResourceConcept;
  }[] = [
    {
      key: "beds",
      label: "BEDS",
      value: percent(hospitalLoad),
      hint: HINTS.beds,
      wide: true,
      concept: "beds",
    },
    {
      key: "trust",
      label: "TRUST",
      value: percent(trust),
      hint: HINTS.trust,
      wide: true,
      concept: "trust",
    },
    {
      key: "strain",
      label: "STRAIN",
      value: String(Math.round(strain)),
      hint: HINTS.strain,
      wide: true,
      concept: "strain",
    },
    {
      key: "cash",
      label: "CASH",
      value: cashWord(cash),
      hint: HINTS.cash,
      wide: true,
      concept: "cash",
    },
    { key: "queue", label: "QUEUE", value: String(queued), hint: HINTS.queue, wide: false },
    { key: "promise", label: "PROMISE", value: String(promises), hint: HINTS.promise, wide: false },
  ];
  const show = (wide: boolean): string => (wide ? "hidden min-[600px]:flex" : "flex");
  return (
    <div
      data-testid="status-chip-row"
      className="status-chip-row flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/60 px-3 py-1 board:hidden"
    >
      <span className={cn("items-center", show(true))}>
        <InfoTip hint={HINTS.condition} side="bottom">
          <span
            data-condition={condition.id}
            className="flex items-center gap-1 font-data text-xs uppercase tracking-widest text-foreground"
          >
            <span aria-hidden="true">{condition.glyph}</span>
            {condition.label}
          </span>
        </InfoTip>
      </span>
      {chips.map((chip) => (
        <span
          key={chip.key}
          data-chip={chip.key}
          data-wide={chip.wide ? "true" : undefined}
          className={cn("items-center", show(chip.wide))}
        >
          <InfoTip hint={chip.hint} side="bottom">
            <span className="flex items-center gap-1 font-data text-xs uppercase tracking-widest text-muted-foreground">
              {chip.concept && <ResourceGlyph concept={chip.concept} />}
              {chip.label} <span className="tabular-nums text-foreground">{chip.value}</span>
            </span>
          </InfoTip>
        </span>
      ))}
      <div className="hidden shrink-0 border-border/60 border-l pl-3 min-[600px]:flex">
        <HorizonInstrument />
      </div>
    </div>
  );
}
