import { useEffect, useRef } from "react";
import { playCue, setMuted } from "@/lib/audio";
import { loadMuted } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

/**
 * Fires every SHD cue from one place, so stepping, alerts, orders, holds and
 * the verdict sound the same wherever they were triggered from. Cues never
 * fire on mount: only on a change after the first render.
 */
export function useAudioEffects(): void {
  const day = useSandbox((s) => s.day);
  const lastStep = useSandbox((s) => s.lastStep);
  const lastCallout = useSandbox((s) => s.lastCallout);
  const resolutions = useSandbox((s) => s.resolutions);
  const directiveCount = resolutions.filter((entry) => entry.kind === "order").length;
  const heldCount = resolutions.length - directiveCount;
  const verdictOpen = useSandbox((s) => s.verdictOpen);
  const previous = useRef({
    day,
    calloutDay: lastCallout?.day ?? null,
    directiveCount,
    heldCount,
    verdictOpen,
  });

  useEffect(() => {
    setMuted(loadMuted());
  }, []);

  useEffect(() => {
    if (day === previous.current.day) return;
    previous.current.day = day;
    playCue(lastStep && lastStep.newEvents > 0 ? "transmission" : "step");
  }, [day, lastStep]);

  useEffect(() => {
    if (!lastCallout || lastCallout.day === previous.current.calloutDay) return;
    previous.current.calloutDay = lastCallout.day;
    playCue(
      lastCallout.tone === "danger"
        ? "danger"
        : lastCallout.tone === "warning"
          ? "warning"
          : "step",
    );
  }, [lastCallout]);

  useEffect(() => {
    if (directiveCount > previous.current.directiveCount) playCue("issue");
    previous.current.directiveCount = directiveCount;
  }, [directiveCount]);

  useEffect(() => {
    if (heldCount > previous.current.heldCount) playCue("hold");
    previous.current.heldCount = heldCount;
  }, [heldCount]);

  useEffect(() => {
    if (verdictOpen && !previous.current.verdictOpen) playCue("verdict");
    previous.current.verdictOpen = verdictOpen;
  }, [verdictOpen]);
}
