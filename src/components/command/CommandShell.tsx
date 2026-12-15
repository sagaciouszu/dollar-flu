import type { ReactNode } from "react";

export interface CommandShellProps {
  bar: ReactNode;
  /** The readout bay: the open slip's page, its order bank and the issue bar. */
  bay: ReactNode;
  /** The aging tray: the queue as slips. */
  tray: ReactNode;
  /** The situation scope: the map instrument in the body column. */
  scope: ReactNode;
  /** The session tape. */
  tape: ReactNode;
  /** The one instrument rail. */
  rail: ReactNode;
  keys: ReactNode;
  /** Map focus: clears the board so the map owns the whole middle area. */
  focused?: boolean;
}

/**
 * The watch desk frame: the fixed console at board width - one instrument rail
 * on the left, one body column (tray, scope, tape), one readout bay on the
 * right - and one disclosure stack below it: the bay first, then the body,
 * then the rail. The bay is first in the DOM at every width, because the page
 * is the work and the rail only browses.
 */
export function CommandShell({
  bar,
  bay,
  tray,
  scope,
  tape,
  rail,
  keys,
  focused = false,
}: CommandShellProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {bar}
      {focused ? (
        <main id="main" className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1">
          <div className="order-1 flex min-h-0 flex-col">{scope}</div>
        </main>
      ) : (
        <main id="main" className="watch-floor">
          <div data-zone="bay" className="watch-zone watch-bay">
            {bay}
          </div>
          <div data-zone="centre" className="watch-zone watch-centre">
            <div className="watch-tray-slot">{tray}</div>
            <div className="watch-scope-slot">{scope}</div>
            <div className="watch-tape-slot">{tape}</div>
          </div>
          <aside data-zone="rail" aria-label="Instrument rail" className="watch-zone watch-rail">
            {rail}
          </aside>
        </main>
      )}
      {keys}
    </div>
  );
}
