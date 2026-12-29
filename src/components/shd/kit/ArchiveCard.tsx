import { useState } from "react";
import { loadArchiveNotes, saveArchiveNote } from "@/lib/archive-notes";
import { cn } from "@/lib/utils";
import type { ArchiveEntry } from "@/sim/model/archive";
import { TextLink } from "./TextLink";

export interface ArchiveCardProps {
  entry: ArchiveEntry;
  /** Opens a crosslinked entry in the same archive. */
  onOpen?: (id: string) => void;
  /** Entries activated in this run; related ids outside it are not listed. */
  activated?: ReadonlySet<string>;
  className?: string;
}

const REGISTER_LABELS: Record<string, string> = {
  isac: "City Emergency ISAC",
  analyst: "City Emergency Analyst",
  human: "FIELD DOCUMENT",
};

/**
 * The reader's margin: a note per entry, filed on this device as it is typed.
 * Keyed by entry id by the caller, so switching entries swaps the note.
 */
function ArchiveNote({ entryId }: { entryId: string }) {
  const [note, setNote] = useState(() => loadArchiveNotes()[entryId] ?? "");
  const update = (value: string) => {
    setNote(value);
    saveArchiveNote(entryId, value);
  };
  return (
    <div className="flex flex-col gap-1 border-t border-border pt-2">
      <label className="flex flex-col gap-1">
        <span className="hud-meta hud-meta-sub">YOUR NOTE</span>
        <textarea
          value={note}
          onChange={(event) => update(event.target.value)}
          rows={3}
          data-note-for={entryId}
          placeholder="What did you conclude?"
          className="w-full resize-none border border-border bg-transparent p-2 font-data text-xs outline-none focus-visible:border-primary"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        {note.trim() ? "Filed on this device." : "Kept on this device, across runs."}
      </p>
    </div>
  );
}

/**
 * One archive entry: id and in-world source stamp on the meta line, title,
 * body in its register voice (ISAC is mono machine voice; human documents
 * are italic), then the subject, related ids and cited sources. Plain
 * text blocks separated by hairlines - no card, no fill, no pill badge.
 * Fields are read defensively so partial entries still render.
 */
export function ArchiveCard({ entry, onOpen, activated, className }: ArchiveCardProps) {
  const register = entry?.register as string | undefined;
  const registerLabel = register ? (REGISTER_LABELS[register] ?? register) : undefined;
  const subject = entry?.subject;
  const sources = entry?.sources ?? [];
  // Only crosslink to entries the run has actually activated: an archive
  // never spoils an entry the player has not reached.
  const related = (entry?.related ?? []).filter((id) => !activated || activated.has(id));

  return (
    <article className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {entry?.id && <span className="hud-meta hud-value">{entry.id}</span>}
        {registerLabel && (
          <span className="inline-flex items-center border border-border px-1.5 py-0.5 font-data text-xs tracking-widest text-foreground uppercase">
            {registerLabel}
          </span>
        )}
      </div>
      {entry?.title && (
        <h3 className="hud-title text-base leading-tight font-semibold break-words">
          {entry.title}
        </h3>
      )}
      {entry?.body && (
        <p
          className={cn(
            "text-sm leading-relaxed break-words",
            register === "isac" && "hud-value font-data",
            register === "human" && "italic",
          )}
        >
          {entry.body}
        </p>
      )}
      {(subject?.id || related.length > 0) && (
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          {subject?.id && (
            <p className="hud-meta">
              Subject:{" "}
              <span
                data-subject-kind={subject.kind}
                data-subject-id={subject.id}
                className="hud-value text-foreground"
              >
                {subject.kind} · {subject.id}
              </span>
            </p>
          )}
          {related.length > 0 && (
            <p className="hud-meta">
              Related:{" "}
              {related.map((id, index) => (
                <span key={id}>
                  {index > 0 && ", "}
                  {onOpen ? (
                    <TextLink
                      kind="archive"
                      data-related-id={id}
                      className="hud-value"
                      onClick={() => onOpen(id)}
                    >
                      {id}
                    </TextLink>
                  ) : (
                    <span data-related-id={id} className="hud-value text-foreground">
                      {id}
                    </span>
                  )}
                </span>
              ))}
            </p>
          )}
        </div>
      )}
      {sources.length > 0 && (
        <ul className="flex flex-col gap-0.5" aria-label="Sources">
          {sources.map((source) => (
            <li key={source} className="text-xs break-words text-muted-foreground">
              {source}
            </li>
          ))}
        </ul>
      )}
      {entry?.id && <ArchiveNote key={entry.id} entryId={entry.id} />}
    </article>
  );
}
