export interface Keybind {
  key: string;
  label: string;
}

export interface KeybindInput {
  mapFocused: boolean;
  selected: string | null;
  /** Whether the open dossier carries orders, which take 1-3. */
  hasOrders: boolean;
}

/**
 * The one keybind list: the footer at sm+ and the keycap sheet below sm both
 * read it, so the shortcuts can never drift between them.
 */
export function keybindsFor({ mapFocused, selected, hasOrders }: KeybindInput): Keybind[] {
  const orderKeys = hasOrders
    ? [
        { key: "1-3", label: "ORDERS" },
        { key: "0", label: "HOLD EVENT" },
        { key: "4", label: "SPEED" },
      ]
    : [{ key: "1-4", label: "SPEED" }];
  return [
    { key: "SPACE", label: "HOLD CLOCK" },
    { key: "→", label: "STEP DAY" },
    ...orderKeys,
    mapFocused
      ? { key: "ESC", label: "EXIT FOCUS" }
      : selected
        ? { key: "ESC", label: "CLEAR REGION" }
        : { key: "CLICK", label: "INSPECT REGION" },
  ];
}
