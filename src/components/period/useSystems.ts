import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { unrestOf } from "@/lib/unrest";
import { UTILITY_SYSTEMS } from "@/sim/utilities";
import { useUtilities } from "@/store/sandbox";

export type SysState = "order" | "watch" | "ok";

export interface SystemCell {
  id: string;
  roundel: string;
  name: string;
  value: string;
  state: SysState;
  dots: number;
  filled: number;
}

const STATE_WORD: Record<SysState, string> = { order: "ORDER", watch: "WATCH", ok: "NOMINAL" };

/**
 * One real state per system the desk reads, and the single ISAC line that
 * names the worst state on the wall. The utilities come from their own
 * reading; the outbreak systems come from the situation readout.
 */
export function useSystems(): { cells: SystemCell[]; isac: string; worst: SystemCell } {
  const {
    rt,
    hospitalLoad,
    trustGovernment,
    trustPublicHealth,
    strain,
    cash,
    activeShare,
    militarized,
  } = useSituationReadout();
  const utilities = useUtilities();
  const unrest = unrestOf({ strain, trustGovernment, activeShare, militarized });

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
      value: system.rungWord,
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

  const worst =
    cells.find((cell) => cell.state === "order") ??
    cells.find((cell) => cell.state === "watch") ??
    cells[0];
  const orderCount = cells.filter((cell) => cell.state === "order").length;
  const watchCount = cells.filter((cell) => cell.state === "watch").length;
  const isac =
    orderCount > 0
      ? `${worst.name.toUpperCase()} // ${STATE_WORD[worst.state]} · ${worst.value} · ${orderCount} SYSTEM${orderCount === 1 ? "" : "S"} AT ORDER`
      : watchCount > 0
        ? `${watchCount} SYSTEM${watchCount === 1 ? "" : "S"} ON WATCH · NONE AT ORDER`
        : "ALL SYSTEMS NOMINAL · NO ORDER STANDING";
  return { cells, isac, worst };
}
