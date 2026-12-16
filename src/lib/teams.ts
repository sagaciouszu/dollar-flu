import type { Tone } from "@/components/shd/kit";
import { TEAMS } from "@/data/teams";
import type { ConditionState } from "@/lib/condition";
import type { UnrestState } from "@/lib/unrest";
import type { CashPressure } from "@/sim/money";

export type TeamStatus = "nominal" | "strained" | "critical" | "offline";

export interface TeamReadout {
  id: string;
  callsign: string;
  role: string;
  status: TeamStatus;
  /** The status in a word, never colour alone. */
  word: string;
  /** The one number or state that desk is watching. */
  metric: string;
  note: string;
  tone: Tone;
}

const META: Record<TeamStatus, { word: string; tone: Tone }> = {
  nominal: { word: "NOMINAL", tone: "success" },
  strained: { word: "STRAINED", tone: "warning" },
  critical: { word: "CRITICAL", tone: "danger" },
  offline: { word: "OFFLINE", tone: "default" },
};

export interface TeamsInput {
  hospitalLoad: number;
  unrest: UnrestState;
  cash: CashPressure;
  archiveCount: number;
  guardDeployed: boolean;
  condition: ConditionState;
}

const percent = (value: number): string => Math.round(value * 100) + "%";

/**
 * The roster as the run sees it. Each desk grades one pressure the player is
 * already managing, so the strip is a second reading of real state, not a cast
 * of decorative characters.
 */
export function teamsOf(input: TeamsInput): TeamReadout[] {
  const medic: TeamStatus =
    input.condition.id === "collapsed"
      ? "offline"
      : input.hospitalLoad >= 1
        ? "critical"
        : input.hospitalLoad >= 0.8
          ? "strained"
          : "nominal";
  const warden: TeamStatus =
    input.unrest.id === "riot"
      ? "critical"
      : input.unrest.id === "protest"
        ? "strained"
        : input.unrest.id === "watch"
          ? "strained"
          : "nominal";
  const courier: TeamStatus =
    input.cash === "run" ? "critical" : input.cash === "hoarding" ? "strained" : "nominal";
  const oracle: TeamStatus =
    input.archiveCount >= 3 ? "nominal" : input.archiveCount >= 1 ? "strained" : "offline";

  const byId: Record<string, { status: TeamStatus; metric: string; note: string }> = {
    oracle: {
      status: oracle,
      metric: input.archiveCount + " FILES",
      note: "Archive intake from intercepted traffic.",
    },
    medic: {
      status: medic,
      metric: percent(input.hospitalLoad) + " BEDS",
      note: "Bed load against surge-adjusted capacity.",
    },
    warden: {
      status: warden,
      metric: input.unrest.label.toUpperCase(),
      note: input.guardDeployed
        ? "Guard deployed: the streets are suppressed, not the cause."
        : "Civil order from strain, trust and caseload.",
    },
    courier: {
      status: courier,
      metric: input.cash.toUpperCase(),
      note: "Cash pressure scales how much infection rides on currency.",
    },
  };

  return TEAMS.map((team) => {
    const read = byId[team.id];
    const meta = META[read.status];
    return {
      id: team.id,
      callsign: team.callsign,
      role: team.role,
      status: read.status,
      word: meta.word,
      metric: read.metric,
      note: read.note,
      tone: meta.tone,
    };
  });
}
