import { fileNavOf } from "@/lib/file-nav";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

/**
 * The shared position read for the inbox, the file record and the open file.
 * One selector set, one answer: which file is current at the live edge, and
 * whether the open file or the head stands behind it.
 */
export function useFileNav() {
  const events = useSandbox((s) => s.events);
  const resolutions = useSandbox((s) => s.resolutions);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);
  const engineDay = useSandbox((s) => s.engine.day);
  const openKey = useSandbox((s) => s.dossierEvent);
  const returnToLive = useWatch((s) => s.returnToLive);
  const nav = fileNavOf({ events, resolutions, level, day, engineDay, openKey });
  return { ...nav, openKey, returnToLive };
}
