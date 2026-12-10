import type { ComponentProps } from "react";

/**
 * The SHD surface: a flat panel with L-shaped corner brackets instead of the
 * rounded card language. Purely presentational - layout stays with the caller.
 */
export function Panel({ children, className = "", ...props }: ComponentProps<"section">) {
  return (
    <section
      className={`shd-panel relative border border-border/60 bg-card/40 ${className}`}
      {...props}
    >
      <span className="shd-corner shd-corner-tl" aria-hidden="true" />
      <span className="shd-corner shd-corner-tr" aria-hidden="true" />
      <span className="shd-corner shd-corner-bl" aria-hidden="true" />
      <span className="shd-corner shd-corner-br" aria-hidden="true" />
      {children}
    </section>
  );
}
