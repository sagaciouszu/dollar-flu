export interface Keybind {
  key: string;
  label: string;
  /** Only shown where the footer has room; the keycap sheet lists it always. */
  wide?: boolean;
}

export interface KeybindInput {
  mapFocused: boolean;
  selected: string | null;
  /** Whether the open dossier carries orders, which take 1-3 and Enter. */
  hasOrders: boolean;
  /** Whether the run has ended and R can rewind it in place. */
  canRewind?: boolean;
  /** Whether the head or the open file stands behind the live edge, so N returns. */
  reviewing?: boolean;
  /** Whether the clock is running, so Space holds it instead of advancing. */
  playing?: boolean;
}

/**
 * The one keybind list: the footer at sm+ and the keycap sheet below sm both
 * read it, so the shortcuts can never drift between them. The grammar of the
 * live beat: digits select an order, Enter commits it, Space advances, R
 * rewinds an ended run.
 */
export function keybindsFor({
  mapFocused,
  selected,
  hasOrders,
  canRewind = false,
  reviewing = false,
  playing = false,
}: KeybindInput): Keybind[] {
  const orderKeys = hasOrders
    ? [
        { key: "1-3", label: "SELECT ORDER" },
        { key: "ENTER", label: "ISSUE ORDER" },
        { key: "0", label: "HOLD" },
      ]
    : [{ key: "1-4", label: "SPEED" }];
  return [
    { key: "MOD K", label: "COMMAND", wide: true },
    { key: "SPACE", label: hasOrders ? "ADVANCE DAY" : playing ? "HOLD CLOCK" : "ADVANCE" },
    ...(canRewind ? [{ key: "R", label: "REWIND" }] : []),
    ...(reviewing ? [{ key: "N", label: "RETURN TO LIVE" }] : []),
    ...orderKeys,
    mapFocused
      ? { key: "ESC", label: "EXIT FOCUS" }
      : selected
        ? { key: "ESC", label: "CLEAR REGION" }
        : { key: "CLICK", label: "INSPECT REGION" },
  ];
}
