import { Assets } from "pixi.js";

/** Alias of the TD2 HUD icon sheet, served from public/sprites. */
export const HUD_ICON_SHEET = "td2-hud";

/** The atlas URL, resolved by Vite from public/. */
export const HUD_ICON_SOURCE = "sprites/td2-hud.json";

let registered = false;
let loading: Promise<unknown> | null = null;

/**
 * Loads the HUD icon sheet once. Frames load as `td2-hud/<frame>`, which
 * hudIcon builds; nothing here depends on WebGL until a Sprite is made.
 */
export function loadHudIcons(): Promise<unknown> {
  if (!registered) {
    Assets.add({ alias: HUD_ICON_SHEET, src: HUD_ICON_SOURCE });
    registered = true;
  }
  loading ??= Assets.load(HUD_ICON_SHEET);
  return loading;
}

/** The texture alias for one icon frame, e.g. the tardigrade buff. */
export function hudIcon(frame: string): string {
  return HUD_ICON_SHEET + "/" + frame;
}
