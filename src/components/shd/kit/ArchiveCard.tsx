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

/**
 * Diegetic provenance labels (lore-bible): in fiction the register/source
 * reads as an archive stamp, never as a doc tag. Canon is SHD ARCHIVE,
 * research ANALYST MODEL, placeholder AGENT NOTE. Wiki and inference keep
 * the split visible - they never borrow the archive stamp.
 */
const PROVENANCE_LABELS: Record<string, string> = {
  canon: "SHD ARCHIVE",
  research: "ANALYST MODEL",
  placeholder: "AGENT NOTE",
  wiki: "WIKI COMPILATION",
  inference: "ANALYST INFERENCE",
};

const REGISTER_LABELS: Record<string, string> = {
  isac: "ISAC",
  analyst: "SHD ANALYST",
  human: "FIELD DOCUMENT",
};

/**
 * One archive entry: id and provenance stamp on the meta line, title,
 * body in its register voice (ISAC is mono machine voice; human documents
 * are italic), then the subject, related ids and cited sources. Plain
 * text blocks separated by hairlines - no card, no fill, no pill badge.
 * Fields are read defensively so partial entries still render.
 */
export function ArchiveCard({ entry, onOpen, activated, className }: ArchiveCardProps) {
  const provenance = entry?.provenance as string | undefined;
  // Unknown provenance must never borrow the canon stamp: show the raw
  // value, and a neutral UNFILED stamp when provenance is missing.
  const provenanceLabel = provenance ? (PROVENANCE_LABELS[provenance] ?? provenance) : "UNFILED";
  const register = entry?.register as string | undefined;
  const registerLabel = register ? (REGISTER_LABELS[register] ?? register) : undefined;
  const subject = entry?.subject;
  const sources = entry?.sources ?? [];
  // Only crosslink to entries the run has actually activated: an archive
  // never spoils an entry the player has not reached.
  const related = (entry?.related ?? []).filter((id) => !activated || activated.has(id));

  return (
    <article className={cn("flex min-w-0 flex-col gap-2", className)} data-provenance={provenance}>
      <div className="flex flex-wrap items-center gap-2">
        {entry?.id && <span className="hud-meta hud-value">{entry.id}</span>}
        <span
          data-provenance-tag={provenance ?? ""}
          className="inline-flex items-center border border-border px-1.5 py-0.5 font-data text-xs tracking-widest text-foreground uppercase"
        >
          {provenanceLabel}
        </span>
        {registerLabel && <span className="hud-meta hud-meta-sub">{registerLabel}</span>}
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
    </article>
  );
}
