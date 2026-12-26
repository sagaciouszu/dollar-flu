import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { unrestOf } from "@/lib/unrest";
import { UTILITY_CAUSE_WORDS, UTILITY_SYSTEMS, type UtilitySystemReading } from "@/sim/utilities";
import { useDarkZone, useUtilities } from "@/store/sandbox";

export type SysState = "order" | "watch" | "ok";

/**
 * The cells the systems strip prints: the utility ladder, civil order,
 * command integrity and (once the cordon stands) the Dark Zone's books. The
 * outbreak numbers are on the instrument line, so they are not repeated here;
 * command integrity has no other surface and must stay. The strip builds
 * only these cells (centralized 26 Dec: the phantom outbreak cells that were
 * built then filtered out unseen are gone, with their rival thresholds).
 */
export const STRIP_CELL_IDS: ReadonlySet<string> = new Set([
  ...UTILITY_SYSTEMS,
  "civil",
  "command",
  "dark-zone",
]);

export interface SystemCell {
  id: string;
  name: string;
  value: string;
  state: SysState;
}

/**
 * A utility's strip value: the rung alone when nominal, the rung and the cause
 * when not. The cause words come from the utilities model, so the strip and the
 * ISAC line cannot name the same cause differently.
 */
export function utilityCellValue(system: UtilitySystemReading): string {
  return system.rung === "nominal"
    ? system.rungWord
    : `${system.rungWord} · ${UTILITY_CAUSE_WORDS[system.cause]}`;
}

/**
 * The Dark Zone's strip value: the contamination level and the gate, the two
 * numbers its orders move. The name cell carries the zone, so the value stays
 * short enough for the phone.
 */
export function darkZoneCellValue(reading: {
  contamination: number;
  supplies: number;
  gateWord: string;
}): string {
  return `${reading.contamination} · SUP ${reading.supplies.toFixed(1)} · ${reading.gateWord}`;
}

/**
 * One real state per system the desk reads. The utilities come from their own
 * reading; civil order is derived from strain and trust. The strip groups
 * every cell, so no "worst" or announcement line is derived here - the
 * condition readout and the arrival announcer own their announcements (one
 * live region per change, per the SHD interface rules).
 */
export function useSystems(): { cells: SystemCell[] } {
  const { strain, trustGovernment, activeShare, guardStrength, commandIntegrity } =
    useSituationReadout();
  const utilities = useUtilities();
  const darkZone = useDarkZone();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, guardStrength });

  const cells: SystemCell[] = [
    {
      id: "civil",
      name: "Civil",
      value: unrest.label.toUpperCase(),
      state:
        unrest.id === "riot"
          ? "order"
          : unrest.id === "protest" || unrest.id === "watch"
            ? "watch"
            : "ok",
    },
    {
      id: "command",
      name: "Command",
      value: `${commandIntegrity.value} ${commandIntegrity.word}`,
      state:
        commandIntegrity.band === "agenda" || commandIntegrity.band === "loose"
          ? "order"
          : commandIntegrity.band === "strained"
            ? "watch"
            : "ok",
    },
  ];

  for (const id of UTILITY_SYSTEMS) {
    const system = utilities.systems[id];
    cells.push({
      id,
      name: system.label,
      value: utilityCellValue(system),
      state: system.rung === "down" ? "order" : system.rung === "nominal" ? "ok" : "watch",
    });
  }
  if (darkZone) {
    cells.push({
      id: "dark-zone",
      name: "Dark Zone",
      value: darkZoneCellValue(darkZone),
      state:
        darkZone.rung === "lost" || darkZone.rung === "critical"
          ? "order"
          : darkZone.rung === "strained"
            ? "watch"
            : "ok",
    });
  }
  return { cells };
}
