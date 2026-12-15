import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  /** The year ruler: the working row and the whole-year overview. */
  ruler: ReactNode;
  /** The aging tray, beside the ruler from the board width up. */
  tray: ReactNode;
  /** The hour gate: the advance control and what it names. */
  gate: ReactNode;
  /** The open file page: transmission, idle, report or return. */
  file: ReactNode;
  /** The order bank, telegraph and issue control. */
  orders: ReactNode;
  /** The situation scope: the map instrument. */
  scope: ReactNode;
  /** The instrument readings. */
  instruments: ReactNode;
  /** The session tape. */
  tape: ReactNode;
  keys: ReactNode;
  /** Map focus: clears the board so the map owns the whole middle area. */
  focused?: boolean;
}

/**
 * The watch line frame: the bar, the year band (ruler and tray), the hour
 * gate, then the deck - the file column on the left and the decision rail on
 * the right at board width - and the key footer.
 *
 * The deck is one grid. The file comes first in the DOM because the page is
 * the work; below the board width the order bank follows it, and at board
 * width the bank moves to the top of the right column while the rail keeps
 * the scope, the instruments and the tape. The rail is a landmark at every
 * width, reached last.
 */
export function CommandShell({
  bar,
  ruler,
  tray,
  gate,
  file,
  orders,
  scope,
  instruments,
  tape,
  keys,
  focused = false,
}: CommandShellProps) {
  return (
    <div className="wl-app flex min-h-dvh flex-col">
      {bar}
      {focused ? (
        <main id="main" className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1">
          <div className="order-1 flex min-h-0 flex-col">{scope}</div>
        </main>
      ) : (
        <>
          <div data-zone="band" className="wl-band">
            <div data-zone="ruler" className="wl-ruler-slot">
              {ruler}
            </div>
            <aside data-zone="tray" aria-label="Aging tray" className="wl-tray-slot">
              {tray}
            </aside>
          </div>
          <div data-zone="gate" className="wl-gate-slot">
            {gate}
          </div>
          <main id="main" className="wl-deck">
            <div data-zone="file" className="wl-file-col">
              {file}
            </div>
            <div data-zone="orders" className="wl-orders-slot">
              {orders}
            </div>
            <aside data-zone="rail" aria-label="Instrument rail" className="wl-rail">
              <div className="wl-rail-scope">{scope}</div>
              <div className="wl-rail-instruments">{instruments}</div>
              <div className="wl-rail-tape">{tape}</div>
            </aside>
          </main>
        </>
      )}
      {keys}
    </div>
  );
}
