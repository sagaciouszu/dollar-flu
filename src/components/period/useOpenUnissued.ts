import { eventKey } from "@/lib/event-key";
import { useSandbox } from "@/store/sandbox";

/**
 * True while the open transmission still has orders to issue: the advance
 * control is shut until the file is signed or held, exactly like the hour gate.
 */
export function useOpenUnissued(): boolean {
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const openEvent = dossierEvent
    ? events.find((entry) => eventKey(entry) === dossierEvent)
    : undefined;
  return (
    openEvent !== undefined &&
    (openEvent.actions?.length ?? 0) > 0 &&
    !resolutions.some((entry) => entry.eventId === openEvent.id)
  );
}
