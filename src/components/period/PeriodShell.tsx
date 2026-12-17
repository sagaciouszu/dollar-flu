import type { ReactNode } from "react";

export interface PeriodShellProps {
  /** The mast: identity, the year instrument, the advance control. */
  bar: ReactNode;
  /** The situation field: map, instruments, one reading line. */
  field: ReactNode;
  /** Every other system as one quiet line. */
  lines: ReactNode;
  /** The day's tally and wire rows, under the field. */
  wire: ReactNode;
  /** The one open document, docked at the right edge. */
  file: ReactNode;
  keys: ReactNode;
}

/**
 * The operational period as one document: a mast, the situation field, the
 * desk lines, the day wire, one open file and the keys. Nothing is boxed;
 * sections are separated by a hairline rule and whitespace.
 */
export function PeriodShell({ bar, field, lines, wire, file, keys }: PeriodShellProps) {
  return (
    <div className="op-app q-desk">
      {bar}
      <main id="main" className="q-doc">
        {field}
        {lines}
        <div className="q-wire-slot">{wire}</div>
        <section id="file" className="q-file" tabIndex={-1} aria-label="Open file">
          {file}
        </section>
      </main>
      {keys}
    </div>
  );
}
