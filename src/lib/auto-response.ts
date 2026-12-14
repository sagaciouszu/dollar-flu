import type { Intervention, InterventionKind, RunConfig, Snapshot } from "@/sim/types";

/** Agency response thresholds: hospitalized cases or deaths in the US aggregate. */
export const DETECTION_HOSPITALIZED = 25;
export const DETECTION_DEATHS = 10;

const LADDER: InterventionKind[] = ["isolation", "ringVax", "massVax", "travelIntl"];

const STANDARD_STRENGTH: Record<string, number> = {
  isolation: 0.7,
  ringVax: 0.8,
  massVax: 0.9,
  travelIntl: 0.8,
};

export function isDetected(snapshot: Snapshot): boolean {
  const us = snapshot.aggregates.get("US");
  if (!us) return false;
  return us.h > DETECTION_HOSPITALIZED || us.d > DETECTION_DEATHS;
}

/**
 * The next policy-ladder step the agencies would enact, if any.
 * `detectedDay` is the first day the outbreak was recognised (null if not yet).
 */
export function autoResponseStep(
  config: RunConfig,
  day: number,
  snapshot: Snapshot,
  detectedDay: number | null,
): Intervention | null {
  if (config.autoResponse === "off") return null;
  if (!isDetected(snapshot)) return null;
  const detected = detectedDay ?? day;
  const lag =
    config.autoResponse === "aggressive"
      ? Math.floor(config.responseLagDays / 2)
      : config.responseLagDays;
  if (day < detected + lag) return null;
  const enacted = new Set(
    config.interventions
      .filter((entry) => entry.endDay === undefined || day < entry.endDay)
      .map((entry) => entry.kind),
  );
  const next = LADDER.find((kind) => !enacted.has(kind));
  if (!next) return null;
  return {
    kind: next,
    startDay: day,
    strength: config.autoResponse === "aggressive" ? 1 : (STANDARD_STRENGTH[next] ?? 0.8),
  };
}
