import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { nextHorizon } from "@/lib/horizon";
import { mapPins, newestPinByPatch, pinsByPatch } from "@/lib/map-pins";
import { activeFlags } from "@/lib/threads";
import { useSandbox } from "@/store/sandbox";
import { InstrumentWall } from "./InstrumentWall";
import { ConditionGlyph, conditionLevel } from "./PeriodHead";
import { pad3 } from "./periodChrome";
import { ScopePlate } from "./ScopePlate";
import { SystemsStrip } from "./SystemsStrip";

/**
 * The situation field: the borough silhouette, the six live instruments and
 * one reading line - condition with its cause and days-to-failure, next
 * horizon, systems. It is the only place the outbreak numbers are printed
 * and the only condition readout on screen.
 */
export function SituationField({ fileOpen = false }: { fileOpen?: boolean }) {
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const threads = useSandbox((s) => s.threads);
  const events = useSandbox((s) => s.events);
  const { condition } = useSituationReadout();
  const level = conditionLevel(condition.id);
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  const next = nextHorizon({
    day,
    interventions: config.interventions,
    scheduled: threads.scheduled,
    condition,
    activeFlags: active,
  });
  const pins = mapPins(events);
  return (
    <section className="q-field" data-file={fileOpen ? "open" : "closed"} aria-label="Situation">
      <ScopePlate pinCounts={pinsByPatch(pins)} pinKeys={newestPinByPatch(pins)} />
      <div className="q-field-main">
        <InstrumentWall />
        <p className="q-readline">
          {/* Keyed by the rung: one 200ms settle per change, guarded in CSS. */}
          <span
            key={condition.id}
            className="q-cond q-cond-settle"
            data-readout="condition"
            data-level={level}
          >
            <ConditionGlyph level={level} />
            <span className="hud-primary">{condition.label}</span>
          </span>
          {condition.cause && (
            <>
              <span className="q-sep" aria-hidden="true">
                ·
              </span>
              <span>{condition.cause}</span>
            </>
          )}
          {condition.daysToFailure !== null && Number.isFinite(condition.daysToFailure) && (
            <>
              <span className="q-sep" aria-hidden="true">
                ·
              </span>
              <span>{condition.daysToFailure}D</span>
            </>
          )}
          <span className="q-sep" aria-hidden="true">
            ·
          </span>
          <span>
            Next horizon <b>D{pad3(next ? day + next.days : 365)}</b>
          </span>
          <span className="q-sep" aria-hidden="true">
            ·
          </span>
          <span data-readout="status">
            <SystemsStrip />
          </span>
        </p>
      </div>
    </section>
  );
}
