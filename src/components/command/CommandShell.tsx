import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  forecast: ReactNode;
  dossier: ReactNode;
  map: ReactNode;
  status: ReactNode;
  operations: ReactNode;
  keys: ReactNode;
}

/**
 * The five-zone command board frame: bar and forecast across the top, the
 * dossier / map / status middle, then the operations deck and keycap footer.
 * It only places slots - every zone component owns its own data and chrome.
 * Below lg the map leads and the dossier follows; the status rail is hidden
 * because its condition line lives in the command bar as a chip.
 */
export function CommandShell({
  bar,
  forecast,
  dossier,
  map,
  status,
  operations,
  keys,
}: CommandShellProps) {
  return (
    <div className="flex min-h-dvh flex-col gap-2 p-2 lg:h-dvh">
      {bar}
      {forecast}
      <main
        id="main"
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(180px,45%)_minmax(0,1fr)] lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(220px,280px)] lg:grid-rows-1"
      >
        <aside aria-label="Dossier" className="relative order-2 flex min-h-0 flex-col lg:order-1">
          {dossier}
        </aside>
        <div className="order-1 flex min-h-0 flex-col lg:order-2">{map}</div>
        <aside aria-label="Status" className="order-3 hidden min-h-0 flex-col lg:flex">
          {status}
        </aside>
      </main>
      {operations}
      {keys}
    </div>
  );
}
