import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  forecast: ReactNode;
  dossier: ReactNode;
  /** The open event's page. Its presence puts the board in decision mode. */
  decision?: ReactNode;
  /** The one log stream under the decision page. */
  log?: ReactNode;
  /** The session tape: the run's shape and its queue, a strip or a left-edge ledger. */
  tape?: ReactNode;
  map: ReactNode;
  status: ReactNode;
  operations: ReactNode;
  keys: ReactNode;
  /** Map focus: clears the board so the map owns the whole middle area. */
  focused?: boolean;
}

/**
 * The command board frame: bar and forecast across the top, then the board
 * itself, the operations deck and the keycap footer. It only places slots -
 * every zone component owns its own data and chrome.
 *
 * The tape is the left edge at board width and a compact strip under the
 * decision below it. With no event open the map is the hero. When an event
 * is open the board reflows into decision mode: the event page owns the
 * centre column as one document, the map and status become the context
 * column on the right, and the browsing rail keeps the left column under the
 * ledger. Below the board breakpoint the decision page stacks first, then the
 * tape strip, then the rail. While the map is focused every other slot is
 * dropped and the map takes the whole middle area; the bar, forecast and keys
 * stay.
 */
export function CommandShell({
  bar,
  forecast,
  dossier,
  decision,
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
          className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto] gap-2 overflow-hidden board:min-h-[360px] board:grid-cols-[minmax(240px,300px)_minmax(0,1fr)_minmax(220px,280px)] board:grid-rows-[minmax(0,1fr)_auto]"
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
              className="relative flex h-12 min-h-0 flex-col overflow-hidden border-t border-border/60 pt-2 min-[600px]:h-36 board:col-start-2 board:row-start-2 board:h-auto"
            >
              {log}
            </div>
          )}
          <div
            data-zone="context"
            className="hidden min-h-0 flex-col gap-2 board:col-start-3 board:row-span-2 board:row-start-1 board:flex board:h-auto board:border-l board:border-border/60 board:pl-3"
          >
            <div className="relative flex min-h-0 flex-1 flex-col">{map}</div>
            <aside
              aria-label="Status"
              className="hidden max-h-[16%] min-h-0 flex-col overflow-y-auto board:flex"
            >
              {status}
            </aside>
          </div>
          <div
            data-zone="dossier"
            className="relative order-2 flex min-h-0 flex-col board:col-start-1 board:row-span-2 board:row-start-1"
          >
            {tape !== undefined && (
              <div className="shrink-0 board:max-h-[45%] board:overflow-y-auto">{tape}</div>
            )}
            <div className="hidden min-h-0 flex-1 flex-col board:flex">{dossier}</div>
          </div>
        </main>
      ) : (
        <main
          id="main"
          className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(240px,55%)_minmax(0,1fr)] board:min-h-[360px] board:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)] board:grid-rows-1"
        >
          <div className="relative order-2 flex min-h-0 flex-col board:order-1">
            {tape !== undefined && (
              <div className="shrink-0 board:max-h-[45%] board:overflow-y-auto">{tape}</div>
            )}
            {dossier}
          </div>
          <div className="order-1 flex min-h-0 flex-col board:order-2">{map}</div>
          <aside
            aria-label="Status"
            className="order-3 hidden min-h-0 flex-col board:flex board:border-l border-border/60 board:pl-3"
          >
            {status}
          </aside>
        </main>
      )}
      {!focused && operations}
      {keys}
    </div>
  );
}
