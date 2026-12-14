import { useEffect, useRef, useState } from "react";
import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { eventKey } from "@/lib/event-key";
import { loadInterruptBudget } from "@/lib/settings";
import {
  conditionShift,
  type ShiftPalette,
  shiftBleed,
  shiftGlow,
  shiftPalette,
} from "@/lib/theme-shift";
import { tierOf } from "@/lib/triage";
import { useSandbox } from "@/store/sandbox";

/**
 * The app's semantic tokens, painted from one shift palette. The palette has
 * the tokens the SHD contract actually names; the rest of the root set is
 * derived from them so a shift never leaves a stale colour behind.
 */
export function paletteVariables(palette: ShiftPalette): Record<string, string> {
  const accent = `color-mix(in srgb, ${palette.primary} 12%, transparent)`;
  return {
    "--background": palette.background,
    "--foreground": palette.foreground,
    "--card": palette.card,
    "--card-foreground": palette.foreground,
    "--popover": palette.popover,
    "--popover-foreground": palette.foreground,
    "--primary": palette.primary,
    "--primary-foreground": palette.background,
    "--secondary": palette.primary,
    "--secondary-foreground": palette.background,
    "--muted": `color-mix(in srgb, ${palette.foreground} 6%, transparent)`,
    "--muted-foreground": palette.mutedForeground,
    "--accent": accent,
    "--accent-foreground": palette.primary,
    "--destructive": palette.destructive,
    "--success": palette.success,
    "--warning": palette.warning,
    "--info": palette.info,
    "--border": palette.border,
    "--input": `color-mix(in srgb, ${palette.foreground} 16%, transparent)`,
    "--ring": palette.primary,
    "--chart-1": palette.primary,
    "--chart-2": palette.info,
    "--chart-3": palette.warning,
    "--chart-4": palette.destructive,
    "--chart-5": palette.success,
    "--sidebar": palette.card,
    "--sidebar-foreground": palette.foreground,
    "--sidebar-primary": palette.primary,
    "--sidebar-primary-foreground": palette.background,
    "--sidebar-accent": accent,
    "--sidebar-accent-foreground": palette.primary,
    "--sidebar-border": palette.border,
    "--sidebar-ring": palette.primary,
  };
}

export interface ThemeShiftProps {
  /** The live reduced-motion preference; AppShell already reads it. */
  reducedMotion?: boolean;
}

/**
 * Writes the condition-driven palette onto the root as CSS variables and
 * replays one short attention pulse when the run worsens or an interrupt
 * arrives. Colour is the only thing that changes at a rung; the pulse is
 * opacity and transform, and reduced motion drops it entirely.
 */
export function ThemeShift({ reducedMotion = false }: ThemeShiftProps) {
  const { condition } = useSituationReadout();
  const lastArrival = useSandbox((state) => state.lastArrival);
  const t = conditionShift(condition.id);
  const bleed = shiftBleed(t);
  const glow = shiftGlow(t);
  const [pulse, setPulse] = useState(0);
  const seen = useRef({ t, arrival: lastArrival ? eventKey(lastArrival) : null });

  useEffect(() => {
    const root = document.documentElement;
    const variables: Record<string, string> = {
      ...paletteVariables(shiftPalette(t)),
      "--shift-t": String(t),
      "--shift-bleed": bleed.toFixed(4),
      "--shift-glow": glow.toFixed(3),
      // Blur belongs to the drift, and reduced motion keeps the palette crisp.
      "--shift-blur": reducedMotion ? "0" : glow.toFixed(3),
    };
    const attributes: Record<string, string> = {
      "data-shift": condition.id,
      "data-shift-motion": reducedMotion ? "reduced" : "full",
      "data-shift-bleed": bleed.toFixed(3),
      "data-shift-glow": glow.toFixed(3),
    };
    const previousVariables = new Map<string, string>();
    for (const [name, value] of Object.entries(variables)) {
      previousVariables.set(name, root.style.getPropertyValue(name));
      root.style.setProperty(name, value);
    }
    const previousAttributes = new Map<string, string | null>();
    for (const [name, value] of Object.entries(attributes)) {
      previousAttributes.set(name, root.getAttribute(name));
      root.setAttribute(name, value);
    }
    return () => {
      for (const [name, value] of previousVariables) {
        if (value) root.style.setProperty(name, value);
        else root.style.removeProperty(name);
      }
      for (const [name, value] of previousAttributes) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
    };
  }, [condition.id, t, bleed, glow, reducedMotion]);

  useEffect(() => {
    const arrival = lastArrival ? eventKey(lastArrival) : null;
    const previous = seen.current;
    const worsened = t > previous.t;
    const interrupted =
      lastArrival !== null &&
      arrival !== previous.arrival &&
      tierOf(lastArrival, condition, loadInterruptBudget()) === "interrupt";
    seen.current = { t, arrival };
    if (reducedMotion || (!worsened && !interrupted)) return;
    setPulse((value) => value + 1);
  }, [t, condition, lastArrival, reducedMotion]);

  if (pulse === 0 || reducedMotion) return null;
  return (
    <div
      key={pulse}
      className="shift-pulse"
      data-testid="shift-pulse"
      data-pulse={pulse}
      aria-hidden="true"
    />
  );
}
