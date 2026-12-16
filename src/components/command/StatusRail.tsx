import { PromisePanel } from "@/components/command/DossierRail";
import { runGoals } from "@/lib/goals";
import type { StatusKind } from "@/lib/status";
import { unrestOf } from "@/lib/unrest";
import { activeInterventions } from "@/sim/interventions";
import { MEASURES } from "@/sim/model/measures";
import type { CashPressure } from "@/sim/money";
import { UTILITY_SYSTEMS, type UtilityRung } from "@/sim/utilities";
import { useSandbox, useUtilities } from "@/store/sandbox";
import { ConditionInstrument, useSituationReadout } from "./ConditionInstrument";
import { HorizonInstrument } from "./HorizonInstrument";
import { InstrumentTrack } from "./InstrumentTrack";
import { useOrderProjection } from "./useOrderProjection";

const percent = (value: number): string => `${Math.round(value * 100)}%`;

const GOAL_TONE: Record<StatusKind, string> = {
  nominal: "text-success",
  alert: "text-warning",
  critical: "text-destructive",
  standby: "text-muted-foreground",
};

const CASH_WORD: Record<CashPressure, string> = {
  normal: "NORMAL",
  hoarding: "HOARDING",
  run: "BANK RUN",
};

const RUNG_TONE: Record<UtilityRung, string> = {
  nominal: "text-success",
  strained: "text-warning",
  failing: "text-warning",
  down: "text-destructive",
};

function Readout({
  label,
  glyph,
  value,
  tone = "text-foreground",
}: {
  label: string;
  glyph?: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border/60 py-1 font-data text-xs">
      <span className="hud-meta shrink-0">{label}</span>
      <span className="flex min-w-0 items-baseline gap-1 text-right">
        {glyph && (
          <span aria-hidden="true" className={tone}>
            {glyph}
          </span>
        )}
        <b className={`truncate text-sm font-normal tracking-[0.04em] ${tone}`}>{value}</b>
      </span>
    </div>
  );
}

/**
 * The instrument rail: condition first, then the scaled tracks that carry the
 * live outbreak - Rt, both trusts, strain, ward load - the named readouts and
 * the promises on the wall. Every track has a written value and a scale note;
 * a selected order's projection rides the same tracks as a dashed ghost.
 */
export function StatusRail() {
  const {
    condition,
    hospitalLoad,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    rt,
    deaths,
    activeShare,
    militarized,
  } = useSituationReadout();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, militarized });
  const goals = runGoals({ hospitalLoad, unrest: unrest.score, rt, activeShare });
  const projection = useOrderProjection();
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const active = activeInterventions(config, day);
  const utilities = useUtilities();
  const promises = useSandbox((s) => s.threads.promises.length);
  const closures = useSandbox((s) => s.threads.closures.length);
  const ghosting = projection.orderId !== null;
  const governmentBinding = trustGovernment < trustPublicHealth;

  return (
    <div data-readout="status" className="flex min-h-0 flex-col gap-2 overflow-y-auto pb-1">
      <div className="rail-head flex items-baseline justify-between gap-2 border-b border-border pb-1.5">
        <span className="hud-meta">Instrument rail</span>
        <span className="hud-meta hud-value">SHD-7</span>
      </div>

      <div className="flex flex-col gap-1">
        <ConditionInstrument condition={condition} />
        <HorizonInstrument />
      </div>

      <section
        aria-label="Run objectives"
        className="flex flex-col gap-1 border-y border-border/60 py-1.5"
      >
        <span className="hud-meta">Objectives</span>
        {goals.map((goal) => (
          <div
            key={goal.id}
            className="flex items-baseline justify-between gap-2 font-data text-xs"
          >
            <span className="hud-meta shrink-0">{goal.label}</span>
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span className="truncate text-muted-foreground">{goal.note}</span>
              <b className={`shrink-0 font-normal ${GOAL_TONE[goal.status]}`}>{goal.grade}</b>
            </span>
          </div>
        ))}
      </section>

      <section
        aria-label="Utilities"
        className="flex flex-col gap-1 border-y border-border/60 py-1.5"
      >
        <span className="hud-meta">Utilities</span>
        {UTILITY_SYSTEMS.map((id) => {
          const system = utilities.systems[id];
          return (
            <div key={id} className="flex items-baseline justify-between gap-2 font-data text-xs">
              <span className="hud-meta shrink-0">{system.label.toUpperCase()}</span>
              <span className="flex min-w-0 items-baseline gap-1.5">
                <span className="truncate text-muted-foreground">{system.causeLine}</span>
                <span aria-hidden="true" className={RUNG_TONE[system.rung]}>
                  {system.glyph}
                </span>
                <b className={`shrink-0 font-normal ${RUNG_TONE[system.rung]}`}>
                  {system.rungWord}
                </b>
              </span>
            </div>
          );
        })}
      </section>

      <div className="instrument-grid flex flex-col">
        <InstrumentTrack
          id="rt"
          label="Rt"
          value={rt.toFixed(2)}
          scale={5}
          reading={rt}
          bands={[
            { from: 0, to: 1, tone: "ok" },
            { from: 1, to: 2, tone: "warn" },
            { from: 2, to: 5, tone: "bad" },
          ]}
          ticks={[{ at: 1 }, { at: 2 }, { at: 3 }, { at: 4 }]}
          ghost={ghosting ? projection.rtAfter : null}
          note="SCALE 0-5 · CONTAINED <1 · WATCH 1-2"
        />
        <InstrumentTrack
          id="trust"
          label="Government trust"
          value={percent(trustGovernment)}
          scale={1}
          reading={trustGovernment}
          bands={[
            { from: 0, to: 0.1, tone: "bad" },
            { from: 0.1, to: 0.4, tone: "warn" },
            { from: 0.4, to: 1, tone: "ok" },
          ]}
          ticks={[{ at: 0.1 }, { at: 0.25 }, { at: 0.4 }]}
          ghost={
            ghosting && projection.trustTarget === "government" ? projection.governmentAfter : null
          }
          hint={governmentBinding ? "LOWEST RESERVOIR" : undefined}
          note="BANDS 40 / 25 / 10"
        />
        <InstrumentTrack
          id="ph"
          label="Public-health trust"
          value={percent(trustPublicHealth)}
          scale={1}
          reading={trustPublicHealth}
          bands={[
            { from: 0, to: 0.1, tone: "bad" },
            { from: 0.1, to: 0.4, tone: "warn" },
            { from: 0.4, to: 1, tone: "ok" },
          ]}
          ticks={[{ at: 0.1 }, { at: 0.25 }, { at: 0.4 }]}
          ghost={
            ghosting && projection.trustTarget === "publicHealth"
              ? projection.publicHealthAfter
              : null
          }
          hint={governmentBinding ? undefined : "LOWEST RESERVOIR"}
          note="BANDS 40 / 25 / 10"
        />
        <InstrumentTrack
          id="strain"
          label="Strain"
          value={String(Math.round(strain))}
          scale={100}
          reading={strain}
          bands={[
            { from: 0, to: 30, tone: "ok" },
            { from: 30, to: 60, tone: "warn" },
            { from: 60, to: 100, tone: "bad" },
          ]}
          ticks={[{ at: 30 }, { at: 60 }, { at: 90 }]}
          ghost={ghosting ? projection.strainAfter : null}
          note="BANDS 30 / 60 / 90"
        />
        <InstrumentTrack
          id="load"
          label="Ward load"
          value={percent(hospitalLoad)}
          scale={1.5}
          reading={hospitalLoad}
          bands={[
            { from: 0, to: 0.8, tone: "ok" },
            { from: 0.8, to: 1, tone: "warn" },
            { from: 1, to: 1.5, tone: "bad" },
          ]}
          ticks={[{ at: 0.8 }, { at: 1 }]}
          note="SCALE 0-150% · OVER CAPACITY >100%"
        />
      </div>

      <div className="flex flex-col">
        <Readout
          label="Cash"
          glyph={cash === "run" ? "!" : "◈"}
          value={CASH_WORD[cash]}
          tone={
            cash === "run" ? "text-destructive" : cash === "hoarding" ? "text-warning" : undefined
          }
        />
        <Readout
          label="Unrest"
          glyph="○"
          value={unrest.label.toUpperCase()}
          tone={unrest.id === "riot" ? "text-destructive" : undefined}
        />
        <Readout label="Deaths" value={new Intl.NumberFormat("en-US").format(deaths)} />
        <Readout
          label="In force"
          value={
            active.length === 0
              ? "NONE"
              : active
                  .slice(0, 3)
                  .map((entry) => MEASURES[entry.kind].label.toUpperCase())
                  .join(" · ") + (active.length > 3 ? ` +${active.length - 3}` : "")
          }
          tone={active.length > 0 ? "text-foreground" : "text-muted-foreground"}
        />
      </div>

      <section
        aria-label="Promises on the wall"
        className="flex flex-col border-t border-border/60 pt-2"
      >
        <div className="flex items-baseline justify-between gap-2 pb-1 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
          <span>Promises</span>
          <span className="font-data">{promises} OPEN</span>
        </div>
        {promises === 0 && closures === 0 ? (
          <p className="py-1 font-data text-xs leading-relaxed text-muted-foreground">
            NO OPEN PROMISES.
            <br />
            AN ORDER THAT RETURNS FILES HERE.
          </p>
        ) : (
          <PromisePanel idPrefix="rail" />
        )}
      </section>
    </div>
  );
}
