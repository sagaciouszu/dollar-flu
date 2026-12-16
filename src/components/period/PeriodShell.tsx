import type { ReactNode } from "react";

export interface PeriodShellProps {
  /** The ICS head: identity, operational period, condition, clock, advance. */
  bar: ReactNode;
  /** The incident strip: the active incident and the one ISAC line. */
  incident: ReactNode;
  /** The queue column, with the period log under it. */
  queue: ReactNode;
  /** The printed file column. */
  file: ReactNode;
  /** The context column: time, condition, systems, borough plate, promises, board. */
  context: ReactNode;
  keys: ReactNode;
}

/**
 * The operational period frame: the ICS head over the incident strip, the
 * three-edge board (queue, printed file, context column), and the keys.
 * At 860 the board stacks: the queue becomes a tape, the file follows and
 * the context column lays out two-up below it.
 */
export function PeriodShell({ bar, incident, queue, file, context, keys }: PeriodShellProps) {
  return (
    <div className="op-app">
      {bar}
      {incident}
      <main id="main" className="op-board">
        <aside className="op-queue-col op-col" aria-label="Queue">
          {queue}
        </aside>
        <section className="op-file-col op-col" id="file" tabIndex={-1} aria-label="Open file">
          {file}
        </section>
        <aside className="op-ctx-col op-col" aria-label="Status and context">
          {context}
        </aside>
      </main>
      {keys}
    </div>
  );
}
