import { Fragment } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { useOrderProjection } from "@/components/command/useOrderProjection";
import { ResourceGlyph } from "@/lib/resource-glyphs";
import { formatStat } from "@/lib/series";
import { activeOf } from "@/sim/aggregate";
import { useSandbox } from "@/store/sandbox";

/**
 * Strain is banded to 75 (`CONDITION_THRESHOLDS`) and every consumer saturates
 * at 100; past that the exact number is meaningless, so the instrument shows
 * the ceiling instead of a four-month running total.
 */
const strainText = (value: number): string => (value >= 100 ? "100+" : String(Math.round(value)));

interface Reading {
  id: string;
  glyph: Parameters<typeof ResourceGlyph>[0]["concept"];
  label: string;
  value: string;
  /** Low and high read of a value the model only bounds, as fractions. */
  range?: [number, number] | null;
}

/**
 * The instrument line: six live values, one glyph and one label each. While
 * an order is selected the wall names it and shows price direction only
 * (Rt/Trust/Strain arrows); the exact before-after numbers live solely in
 * the order telegraph (iterative round 4, converged). No arcs, no tracks,
 * no repeats of what another line carries.
 */
export function InstrumentWall() {
  const {
    rt,
    hospitalLoad,
    hospitalLoadStaffed,
    trustGovernment,
    trustPublicHealth,
    strain,
    deaths,
  } = useSituationReadout();
  const active = activeOf(useSandbox((s) => s.engine).aggregate("WORLD"));
  const projection = useOrderProjection();
  const priced = projection.orderId !== null;

  const readings: Reading[] = [
    {
      id: "rt",
      glyph: "rising",
      label: "Rt",
      value: rt.toFixed(2),
    },
    // Counts are people: the engine keeps fractions, every other surface
    // rounds them, so the instrument rounds too instead of printing 20.82.
    {
      id: "active",
      glyph: "activeCases",
      label: "Active",
      value: formatStat(Math.round(active)),
    },
    {
      id: "beds",
      glyph: "beds",
      label: "Ward load",
      value: `${Math.round(hospitalLoad * 100)}%`,
      range: hospitalLoadStaffed > hospitalLoad + 0.01 ? [hospitalLoad, hospitalLoadStaffed] : null,
    },
    {
      id: "deaths",
      glyph: "deaths",
      label: "Deaths",
      value: Math.round(deaths).toLocaleString("en-US"),
    },
    {
      id: "trust",
      glyph: "trust",
      label: "Trust",
      value: `${Math.round(trustGovernment * 100)} / ${Math.round(trustPublicHealth * 100)}`,
    },
    {
      id: "strain",
      glyph: "strain",
      label: "Strain",
      value: strainText(strain),
    },
  ];

  const arrow = (after: number, before: number): string =>
    after > before ? "↑" : after < before ? "↓" : "→";
  const direction = priced
    ? [
        projection.rtAfter !== null ? `Rt${arrow(projection.rtAfter, rt)}` : null,
        `Trust${arrow(
          projection.trustTarget === "government"
            ? projection.governmentAfter
            : projection.publicHealthAfter,
          projection.trustTarget === "government" ? trustGovernment : trustPublicHealth,
        )}`,
        `Strain${arrow(projection.strainAfter, strain)}`,
      ]
        .filter((part): part is string => part !== null)
        .join(" ")
    : "";

  return (
    <div className="q-instruments">
      <span className="sr-only">Rt scale: SCALE 0-5, capacity reference 1.0</span>
      <span className="sr-only">Ward load scale: BANDS 40-85, surge at 85 percent</span>
      {readings.map((reading) => (
        <Fragment key={reading.id}>
          {reading.id === "rt" && <span className="q-inst-band">Outbreak</span>}
          {reading.id === "trust" && (
            <>
              <span className="q-inst-band" aria-hidden="true">
                ·
              </span>
              <span className="q-inst-band">Confidence</span>
            </>
          )}
          <span className="q-inst">
            <ResourceGlyph concept={reading.glyph} />
            <span className="q-inst-k">{reading.label}</span>
            <b className="q-inst-v">{reading.value}</b>
            {reading.range && (
              <em
                className="q-inst-k"
                title="Against staffed beds only, the load runs higher: surge beds are the difference."
              >
                ({Math.round(reading.range[0] * 100)}-{Math.round(reading.range[1] * 100)})
              </em>
            )}
          </span>
        </Fragment>
      ))}
      {priced && (
        <span
          className="q-projection"
          role="img"
          aria-label={`Selected order ${projection.label}: ${direction}. Exact prices are in the order telegraph.`}
        >
          <span className="q-inst-k">{projection.label}</span> {direction}
        </span>
      )}
    </div>
  );
}
