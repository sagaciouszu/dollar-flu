import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  forecast: ReactNode;
  dossier: ReactNode;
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
 * Below the board breakpoint the map leads and the dossier follows; the status rail is hidden
 * because its condition line lives in the command bar as a chip. While the
 * map is focused the dossier, status and operations slots are dropped and the
 * map takes the full middle area; the bar, forecast and keys stay.
 */
export function CommandShell({
  bar,
  forecast,
  dossier,
  map,
  status,
  operations,
  keys,
  focused = false,
}: CommandShellProps) {
  return (
    <div className="flex min-h-dvh flex-col gap-2 p-2">
      {bar}
      <div className="shrink-0">{forecast}</div>
      <main
        id="main"
        className={
          focused
            ? "grid min-h-0 flex-1 grid-cols-1 grid-rows-1"
            : "grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(240px,55%)_minmax(0,1fr)] board:min-h-[360px] board:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)] board:grid-rows-1"
        }
      >
        {!focused && (
          <div className="relative order-2 flex min-h-0 flex-col board:order-1">{dossier}</div>
        )}
        <div
          className={
            focused
              ? "order-1 flex min-h-0 flex-col"
              : "order-1 flex min-h-0 flex-col board:order-2"
          }
        >
          {map}
        </div>
        {!focused && (
          <aside
            aria-label="Status"
            className="order-3 hidden min-h-0 flex-col board:flex board:border-l board:border-border/60 board:pl-3"
          >
            {status}
          </aside>
        )}
      </main>
      {!focused && operations}
      {keys}
    </div>
  );
}
