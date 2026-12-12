import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** What a link will open, carried by its glyph as well as its wording. */
export type LinkKind = "dossier" | "archive" | "external" | "map";

const GLYPH: Record<LinkKind, string> = {
  dossier: "▸",
  archive: "▤",
  external: "↗",
  map: "◈",
};

const LABEL: Record<LinkKind, string> = {
  dossier: "opens the dossier",
  archive: "opens the archive",
  external: "opens an external page",
  map: "locates on the map",
};

export interface TextLinkProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind: LinkKind;
  children: ReactNode;
}

/**
 * A text link inside the terminal: orange (actionable), dotted underline,
 * and a destination glyph so the player knows what will open before they
 * commit. External anchors reuse linkClass with an anchor element.
 */
export function TextLink({ kind, children, className, ...props }: TextLinkProps) {
  return (
    <button
      type="button"
      data-link-kind={kind}
      className={cn(
        "inline-flex min-w-0 items-center gap-1 text-left text-primary underline decoration-dotted underline-offset-2 transition-colors hover:decoration-solid focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="shrink-0">
        {GLYPH[kind]}
      </span>
      <span className="min-w-0">{children}</span>
      <span className="sr-only">({LABEL[kind]})</span>
    </button>
  );
}

/** The same affordance for an anchor, e.g. a repository link. */
export function linkClass(className?: string): string {
  return cn(
    "inline-flex items-center gap-1 text-primary underline decoration-dotted underline-offset-2 transition-colors hover:decoration-solid",
    className,
  );
}

export { GLYPH as LINK_GLYPH };
