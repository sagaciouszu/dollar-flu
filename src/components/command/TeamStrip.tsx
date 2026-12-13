import { InfoTip } from "@/components/ui-hints/InfoTip";
import { teamsOf } from "@/lib/teams";
import { unrestOf } from "@/lib/unrest";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

const TONE_TEXT = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  default: "text-muted-foreground",
} as const;

const GLYPH = { nominal: "●", strained: "▲", critical: "■", offline: "○" } as const;

/**
 * The four SHD desks, each grading one pressure the run already carries:
 * intel from archive intake, medical from bed load, civil authority from
 * unrest, logistics from cash. A thin board-width strip above the operations
 * deck. Status is always a glyph plus a word.
 */
export function TeamStrip() {
  const { hospitalLoad, strain, trustGovernment, activeShare, cash, condition, militarized } =
    useSituationReadout();
  const archiveCount = useSandbox((s) => s.archiveActivated.size);
  const unrest = unrestOf({ strain, trustGovernment, activeShare, militarized });
  const teams = teamsOf({
    hospitalLoad,
    unrest,
    cash,
    archiveCount,
    guardDeployed: militarized,
    condition,
  });
  return (
    <div data-testid="team-strip" className="hidden border-t border-border/60 board:flex">
      {teams.map((team) => (
        <div
          key={team.id}
          className="flex min-w-0 flex-1 items-center gap-2 border-r border-border/30 px-2 py-1 last:border-r-0"
        >
          <span aria-hidden="true" className={"text-sm " + TONE_TEXT[team.tone]}>
            {GLYPH[team.status]}
          </span>
          <InfoTip hint={team.role + ". " + team.note} side="top">
            <span className="hud-title text-xs">{team.callsign}</span>
          </InfoTip>
          <span className="min-w-0 flex-1 truncate font-data text-xs text-muted-foreground">
            {team.metric}
          </span>
          <span className={"shrink-0 font-data text-xs tracking-widest " + TONE_TEXT[team.tone]}>
            {team.word}
          </span>
        </div>
      ))}
    </div>
  );
}
