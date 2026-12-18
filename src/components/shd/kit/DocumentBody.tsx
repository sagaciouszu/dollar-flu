import { cn } from "@/lib/utils";
import { DOCUMENT_FORMS, type EventDocumentKind } from "@/sim/model/documents";
import { Prose } from "./Prose";
import { RichText } from "./RichText";

const STAMP = /^\[([^\]]+)\]\s*(.*)$/;

const linesOf = (text: string): string[] =>
  text.split("\n").filter((line) => line.trim().length > 0);

function Spray({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-l-2 border-primary/40 pl-2 font-display text-xs leading-snug tracking-wide text-foreground/90">
      {linesOf(text).map((line) => (
        <p key={line} className="whitespace-pre-wrap">
          <RichText text={line} />
        </p>
      ))}
    </div>
  );
}

function Transcript({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1 border-l-2 border-border pl-2 font-data text-xs text-muted-foreground">
      {linesOf(text).map((line) => {
        const stamp = STAMP.exec(line);
        if (!stamp) {
          return (
            <p key={line} className="whitespace-pre-wrap">
              {line}
            </p>
          );
        }
        const [, mark, rest] = stamp;
        return (
          <p key={line} className="flex items-baseline gap-2">
            <span
              data-document-stamp=""
              className="shrink-0 text-xs tabular-nums text-muted-foreground/80"
            >
              {mark}
            </span>
            <span className="min-w-0 text-xs text-foreground/90">
              <RichText text={rest || " "} />
            </span>
          </p>
        );
      })}
    </div>
  );
}

function Column({ text }: { text: string }) {
  const [headline = "", ...column] = linesOf(text);
  return (
    <div className="flex flex-col gap-1 border-y-2 border-double border-border py-1.5">
      {headline && (
        <p
          data-document-headline=""
          className="font-display text-sm font-semibold leading-tight tracking-tight"
        >
          {headline}
        </p>
      )}
      <div className="flex flex-col gap-1 border-t border-border/60 pt-1">
        {column.map((line) => (
          <p key={line} className="text-xs leading-snug text-muted-foreground">
            <RichText text={line} />
          </p>
        ))}
      </div>
    </div>
  );
}

export function DocumentBody({
  kind,
  text,
  className,
}: {
  kind: EventDocumentKind;
  text: string;
  className?: string;
}) {
  const form = DOCUMENT_FORMS[kind];
  return (
    <article aria-label={form.label} data-document={kind} className={cn("min-w-0", className)}>
      {form.shape === "spray" ? (
        <Spray text={text} />
      ) : form.shape === "transcript" ? (
        <Transcript text={text} />
      ) : form.shape === "column" ? (
        <Column text={text} />
      ) : (
        <Prose text={text} />
      )}
    </article>
  );
}
