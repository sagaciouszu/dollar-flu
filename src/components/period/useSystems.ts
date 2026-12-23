import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { unrestOf } from "@/lib/unrest";
import { UTILITY_CAUSE_WORDS, UTILITY_SYSTEMS, type UtilitySystemReading } from "@/sim/utilities";
import { useDarkZone, useUtilities } from "@/store/sandbox";

export type SysState = "order" | "watch" | "ok";

/**
 * The cells the systems strip prints: the utility ladder, civil order, cash,
 * command integrity and (once the cordon stands) the Dark Zone's books. The
 * outbreak numbers are on the instrument line, so they are not repeated here;
 * command integrity has no other surface and must stay.
 */
export const STRIP_CELL_IDS: ReadonlySet<string> = new Set([
  ...UTILITY_SYSTEMS,
  "civil",
  "cash",
  "command",
  "dark-zone",
]);

export interface SystemCell {
  id: string;
  roundel: string;
  name: string;
  value: string;
  state: SysState;
  dots: number;
  filled: number;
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
 * reading; the outbreak systems come from the situation readout. The strip
 * groups every cell, so no "worst" or announcement line is derived here - the
 * condition readout and the arrival announcer own their announcements (one
 * live region per change, per the SHD interface rules).
 */
export function useSystems(): { cells: SystemCell[] } {
  const {
    rt,
    hospitalLoad,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    activeShare,
    guardStrength,
    commandIntegrity,
  } = useSituationReadout();
  const utilities = useUtilities();
  const darkZone = useDarkZone();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, guardStrength });

  const cells: SystemCell[] = [
    {
      id: "transmission",
      roundel: "TR",
      name: "Transmission",
      value: rt.toFixed(2),
      state: rt > 1.4 ? "order" : rt > 1 ? "watch" : "ok",
      dots: 6,
      filled: Math.max(1, Math.min(6, Math.round(rt * 3))),
    },
    {
      id: "wards",
      roundel: "WD",
      name: "Wards",
      value: `${Math.round(hospitalLoad * 100)}% LOAD`,
      state: hospitalLoad > 0.95 ? "order" : hospitalLoad > 0.8 ? "watch" : "ok",
      dots: 5,
      filled: Math.max(1, Math.min(5, Math.round(hospitalLoad * 4))),
    },
    {
      id: "gov",
      roundel: "GV",
      name: "Gov trust",
      value: `${Math.round(trustGovernment * 100)}`,
      state: trustGovernment < 0.25 ? "order" : trustGovernment < 0.4 ? "watch" : "ok",
      dots: 4,
      filled: Math.max(1, Math.round(trustGovernment * 4)),
    },
    {
      id: "pub",
      roundel: "PB",
      name: "Pub trust",
      value: `${Math.round(trustPublicHealth * 100)}`,
      state: trustPublicHealth < 0.25 ? "order" : trustPublicHealth < 0.4 ? "watch" : "ok",
      dots: 4,
      filled: Math.max(1, Math.round(trustPublicHealth * 4)),
    },
    {
      id: "strain",
      roundel: "ST",
      name: "Strain",
      value: `${Math.round(strain)}`,
      state: strain > 80 ? "order" : strain > 60 ? "watch" : "ok",
      dots: 5,
      filled: Math.max(1, Math.min(5, Math.round(strain / 20))),
    },
    {
      id: "civil",
      roundel: "CV",
      name: "Civil",
      value: unrest.label.toUpperCase(),
      state:
        unrest.id === "riot"
          ? "order"
          : unrest.id === "protest" || unrest.id === "watch"
            ? "watch"
            : "ok",
      dots: 4,
      filled:
        unrest.id === "riot" ? 4 : unrest.id === "protest" ? 3 : unrest.id === "watch" ? 2 : 1,
    },
    {
      id: "command",
      roundel: "CI",
      name: "Command",
      value: `${commandIntegrity.value} ${commandIntegrity.word}`,
      state:
        commandIntegrity.band === "agenda" || commandIntegrity.band === "loose"
          ? "order"
          : commandIntegrity.band === "strained"
            ? "watch"
            : "ok",
      dots: 4,
      filled: Math.max(1, Math.min(4, Math.round(commandIntegrity.value / 25))),
    },
    {
      id: "cash",
      roundel: "CS",
      name: "Cash",
      value: cash.toUpperCase(),
      state: cash === "run" ? "order" : cash === "hoarding" ? "watch" : "ok",
      dots: 3,
      filled: cash === "run" ? 3 : cash === "hoarding" ? 2 : 1,
    },
  ];

  for (const id of UTILITY_SYSTEMS) {
    const system = utilities.systems[id];
    cells.push({
      id,
      roundel: system.label.slice(0, 2).toUpperCase(),
      name: system.label,
      value: utilityCellValue(system),
      state: system.rung === "down" ? "order" : system.rung === "nominal" ? "ok" : "watch",
      dots: 4,
      filled:
        system.rung === "down"
          ? 4
          : system.rung === "failing"
            ? 3
            : system.rung === "strained"
              ? 2
              : 1,
    });
  }
  if (darkZone) {
    cells.push({
      id: "dark-zone",
      roundel: "DZ",
      name: "Dark Zone",
      value: darkZoneCellValue(darkZone),
      state:
        darkZone.rung === "lost" || darkZone.rung === "critical"
          ? "order"
          : darkZone.rung === "strained"
            ? "watch"
            : "ok",
      dots: 4,
      filled:
        darkZone.rung === "lost"
          ? 4
          : darkZone.rung === "critical"
            ? 3
            : darkZone.rung === "strained"
              ? 2
              : 1,
    });
  }
  return { cells };
}
