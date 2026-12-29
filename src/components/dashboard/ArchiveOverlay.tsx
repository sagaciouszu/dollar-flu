import { ArchiveIndex, BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { mergeArchiveUnlocks } from "@/lib/archive-unlocks";
import { visibleArchive } from "@/lib/archive-view";
import { ARCHIVE_ENTRIES, type ArchiveEntry, CHAPTERS, type Chapter } from "@/sim/model/archive";
import { useArchiveActivated, useSandbox } from "@/store/sandbox";

export interface ArchiveOverlayProps {
  /** Defaults to the full registry; injectable so the empty state is testable. */
  entries?: ArchiveEntry[];
  chapters?: Chapter[];
}

/**
 * The SHD archive overlay: a terminal dialog over the chaptered registry.
 * ArchiveIndex composes the index (left) and ArchiveCard detail (right).
 * Only entries activated in this run are rendered: the archive is the run's
 * codex, not a full registry browser. Visibility and the selected entry are
 * UI-only store state, never part of the run config, so archive browsing
 * cannot leak into a share code. Escape is owned by the Base UI dialog
 * (see TerminalDialog).
 */
export function ArchiveOverlay({
  entries = ARCHIVE_ENTRIES,
  chapters = CHAPTERS,
}: ArchiveOverlayProps) {
  const archiveOpen = useSandbox((s) => s.archiveOpen);
  const archiveEntry = useSandbox((s) => s.archiveEntry);
  const archiveActivated = useArchiveActivated();
  const openArchive = useSandbox((s) => s.openArchive);
  const closeArchive = useSandbox((s) => s.closeArchive);
  // The codex is cross-run: reading the archive merges this run's activations
  // into what earlier runs filed, so the run needs no separate archive state.
  const activated = mergeArchiveUnlocks(archiveActivated);
  const visible = visibleArchive(entries, activated);

  return (
    <TerminalDialog
      open={archiveOpen}
      onOpenChange={(open) => {
        if (!open) closeArchive();
      }}
      title="City Emergency Archive"
      subtitle="Green Poison archive index · GP entries"
      className="max-w-4xl"
      footer={
        <>
          <Keycap label="Close">ESC</Keycap>
          <BracketButton size="sm" variant="bracket" className="ml-auto" onClick={closeArchive}>
            Close archive
          </BracketButton>
        </>
      }
    >
      {visible.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-4">
          <p className="hud-title text-sm font-semibold">NO ENTRIES ACTIVATED IN THIS SCENARIO</p>
          <p className="text-sm text-muted-foreground">
            Entries file as events unfold. Continue the run.
          </p>
          <BracketButton size="sm" variant="solid" onClick={closeArchive}>
            CONTINUE RUN
          </BracketButton>
        </div>
      ) : (
        <ArchiveIndex
          entries={visible}
          chapters={chapters}
          selectedId={archiveEntry ?? undefined}
          onSelect={(id) => openArchive(id)}
          activated={activated}
          allEntries={entries}
        />
      )}
    </TerminalDialog>
  );
}
