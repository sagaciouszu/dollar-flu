import { ArchiveIndex, BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { ARCHIVE_ENTRIES, type ArchiveEntry, CHAPTERS, type Chapter } from "@/sim/model/archive";
import { useSandbox } from "@/store/sandbox";

export interface ArchiveOverlayProps {
  /** Defaults to the full registry; injectable so the empty state is testable. */
  entries?: ArchiveEntry[];
  chapters?: Chapter[];
}

/**
 * The SHD archive overlay: a terminal dialog over the chaptered registry.
 * ArchiveIndex composes the index (left) and ArchiveCard detail (right).
 * Visibility and the selected entry are UI-only store state, never part of
 * the run config, so archive browsing cannot leak into a share code.
 * Escape is owned by the Base UI dialog (see TerminalDialog).
 */
export function ArchiveOverlay({
  entries = ARCHIVE_ENTRIES,
  chapters = CHAPTERS,
}: ArchiveOverlayProps) {
  const archiveOpen = useSandbox((s) => s.archiveOpen);
  const archiveEntry = useSandbox((s) => s.archiveEntry);
  const openArchive = useSandbox((s) => s.openArchive);
  const closeArchive = useSandbox((s) => s.closeArchive);

  return (
    <TerminalDialog
      open={archiveOpen}
      onOpenChange={(open) => {
        if (!open) closeArchive();
      }}
      title="SHD ARCHIVE"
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
      {entries.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-4">
          <p className="hud-title text-sm font-semibold">No archive entries</p>
          <p className="text-sm text-muted-foreground">
            Nothing has been filed in this archive yet. Close the archive and continue the run;
            entries are filed as events unfold.
          </p>
        </div>
      ) : (
        <ArchiveIndex
          entries={entries}
          chapters={chapters}
          selectedId={archiveEntry ?? undefined}
          onSelect={(id) => openArchive(id)}
        />
      )}
    </TerminalDialog>
  );
}
