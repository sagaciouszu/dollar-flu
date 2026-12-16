import { type Slip, slipsOf } from "@/lib/aging";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

/** The tray's read of the run: every slip with its age, window and disposition. */
export function useSlips(): Slip[] {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const openedEvents = useSandbox((s) => s.openedEvents);
  const day = useSandbox((s) => s.day);
  const engineDay = useSandbox((s) => s.engine.day);
  const level = useSandbox((s) => s.level);
  const hour = useWatch((s) => s.hour);
  return slipsOf({ events, resolutions, dossierEvent, openedEvents, day, engineDay, level, hour });
}
