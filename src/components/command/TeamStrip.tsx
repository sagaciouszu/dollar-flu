import { InfoTip } from "@/components/ui-hints/InfoTip";
import { type ResourceConcept, ResourceGlyph } from "@/lib/resource-glyphs";
import { teamsOf } from "@/lib/teams";
import { unrestOf } from "@/lib/unrest";
import { useArchiveActivated } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

const TONE_TEXT = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
  default: "text-muted-foreground",
} as const;

/** Each desk's beat, never its state: the status word beside it grades the team. */
const TEAM_CONCEPT: Record<string, ResourceConcept> = {
  oracle: "archive",
  medic: "beds",
  warden: "unrest",
  courier: "cash",
};

/**
 * The four SHD desks, each grading one pressure the run already carries:
 * intel from archive intake, medical from bed load, civil authority from
 * unrest, logistics from cash. A thin board-width strip above the operations
 * deck. The glyph names the desk's beat and the word grades its status; the
 * numbers live in the status rail, so the strip never repeats them.
 */
export function TeamStrip() {
  const { hospitalLoad, strain, trustGovernment, activeShare, cash, condition, militarized } =
    useSituationReadout();
  const archiveCount = useArchiveActivated().size;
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
          <ResourceGlyph
            concept={TEAM_CONCEPT[team.id] ?? "archive"}
            size={14}
            className={TONE_TEXT[team.tone]}
          />
          <InfoTip hint={team.role + ". " + team.note} side="top">
            <span className="hud-title text-xs">{team.callsign}</span>
          </InfoTip>
          <span
            className={"ml-auto shrink-0 font-data text-xs tracking-widest " + TONE_TEXT[team.tone]}
          >
            {team.word}
          </span>
        </div>
      ))}
    </div>
  );
}
