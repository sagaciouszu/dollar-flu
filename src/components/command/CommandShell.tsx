import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  forecast: ReactNode;
  dossier: ReactNode;
  /** The open event's page. Its presence puts the board in decision mode. */
  decision?: ReactNode;
  /** The queue under the decision page. */
  queue?: ReactNode;
  /** The one log stream under the decision page. */
  log?: ReactNode;
  /** The session tape: the run's index, queue and ending under the board. */
  tape?: ReactNode;
  map: ReactNode;
  status: ReactNode;
  operations: ReactNode;
  keys: ReactNode;
  /** Map focus: clears the board so the map owns the whole middle area. */
  focused?: boolean;
}

/**
 * The five-zone command board frame: bar and forecast across the top, the
 * dossier / map / status middle, then the operations deck and keycap footer.
 * It only places slots - every zone component owns its own data and chrome.
 *
 * With no event open the map is the hero. When an event is open the board
 * reflows into decision mode: the event page owns the wide centre-left
 * column, the map and status move to the context column on the right, and
 * the queue and log sit under the decision page. The left rail keeps its
 * browsing tabs in both modes. Below the board breakpoint the decision page
 * stacks above the map in one column; the status rail stays hidden because
 * its condition line lives in the command bar as a chip. While the map is
 * focused every other slot is dropped and the map takes the whole middle
 * area; the bar, forecast and keys stay.
 */
export function CommandShell({
  bar,
  forecast,
  dossier,
  decision,
  queue,
  log,
  tape,
  map,
  status,
  operations,
  keys,
  focused = false,
}: CommandShellProps) {
  const deciding = decision !== undefined;

  return (
    <div className="flex h-dvh flex-col gap-2 overflow-hidden p-2">
      {bar}
      <div
        className={
          deciding
            ? "max-h-16 shrink-0 overflow-y-auto sm:max-h-20 board:max-h-none board:overflow-visible"
            : "shrink-0"
        }
      >
        {forecast}
      </div>
      {focused ? (
        <main id="main" className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1">
          <div className="order-1 flex min-h-0 flex-col">{map}</div>
        </main>
      ) : deciding ? (
        <main
          id="main"
          className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto] gap-2 overflow-hidden board:min-h-[360px] board:grid-cols-[minmax(240px,300px)_minmax(0,1fr)_minmax(220px,280px)] board:grid-rows-[minmax(0,1.4fr)_auto_minmax(0,1fr)]"
        >
          <div
            data-zone="decision"
            className="relative flex min-h-0 flex-col overflow-y-auto board:col-start-2 board:row-start-1 board:overflow-visible"
          >
            {decision}
          </div>
          {log !== undefined && (
            <div
              data-zone="log"
              className="relative flex h-12 min-h-0 flex-col overflow-hidden border-t border-border/60 pt-2 min-[600px]:h-36 board:col-span-2 board:col-start-2 board:row-start-3 board:h-auto"
            >
              {log}
            </div>
          )}
          <div
            data-zone="context"
            className="hidden min-h-0 flex-col gap-2 board:col-start-3 board:row-start-1 board:flex board:h-auto board:border-l board:border-border/60 board:pl-3"
          >
            <div className="relative flex min-h-0 flex-1 flex-col">{map}</div>
            <aside
              aria-label="Status"
              className="hidden max-h-[16%] min-h-0 flex-col overflow-y-auto board:flex"
            >
              {status}
            </aside>
          </div>
          {queue !== undefined && (
            <div
              data-zone="queue"
              className="flex h-12 min-h-0 flex-col overflow-y-auto border-t border-border/60 pt-2 board:col-span-2 board:col-start-2 board:row-start-2 board:h-auto board:max-h-32"
            >
              {queue}
            </div>
          )}
          <div
            data-zone="dossier"
            className="relative hidden min-h-0 flex-col board:col-start-1 board:row-span-3 board:row-start-1 board:flex"
          >
            {dossier}
          </div>
        </main>
      ) : (
        <main
          id="main"
          className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(240px,55%)_minmax(0,1fr)] board:min-h-[360px] board:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)] board:grid-rows-1"
        >
          <div className="relative order-2 flex min-h-0 flex-col board:order-1">{dossier}</div>
          <div className="order-1 flex min-h-0 flex-col board:order-2">{map}</div>
          <aside
            aria-label="Status"
            className="order-3 hidden min-h-0 flex-col board:flex board:border-l board:border-border/60 board:pl-3"
          >
            {status}
          </aside>
        </main>
      )}
      {tape !== undefined && <div className="shrink-0">{tape}</div>}
      {!focused && operations}
      {keys}
    </div>
  );
}
