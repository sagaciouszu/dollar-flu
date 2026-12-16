import { useEffect } from "react";
import {
  clearTelemetry,
  dumpTelemetry,
  recordTelemetry,
  summarizeTelemetry,
  telemetryEnabled,
} from "@/lib/telemetry";
import { useSandbox } from "@/store/sandbox";

declare global {
  interface Window {
    __telemetry?: {
      dump: typeof dumpTelemetry;
      summary: typeof summarizeTelemetry;
      clear: typeof clearTelemetry;
    };
  }
}

/**
 * Playtest instrumentation: the run's events and its diagnostics, recorded in
 * one place. Mounted once, dev builds only. The dump is read from the console
 * with window.__telemetry.summary() or .dump().
 */
export function useTelemetry(): void {
  useEffect(() => {
    if (!telemetryEnabled()) return;
    window.__telemetry = {
      dump: dumpTelemetry,
      summary: summarizeTelemetry,
      clear: clearTelemetry,
    };
    const unsubscribe = useSandbox.subscribe((state, previous) => {
      if (state.day !== previous.day) {
        recordTelemetry("day", {
          day: state.day,
          strain: state.config.strain ?? 0,
          trustGovernment: state.config.trustGovernment ?? 0,
          interventions: state.config.interventions.length,
        });
      }
      if (state.dossierEvent !== previous.dossierEvent) {
        recordTelemetry(state.dossierEvent ? "dossier-open" : "dossier-close", {
          id: state.dossierEvent ?? previous.dossierEvent,
        });
      }
      if (state.arrivalQueue.length > previous.arrivalQueue.length) {
        for (const event of state.arrivalQueue.slice(previous.arrivalQueue.length)) {
          recordTelemetry("arrival", { id: event.id, severity: event.severity });
        }
      }
      if (state.resolutions.length > previous.resolutions.length) {
        for (const entry of state.resolutions.slice(previous.resolutions.length)) {
          recordTelemetry("resolution", {
            kind: entry.kind,
            id: entry.kind === "order" ? entry.directiveId : entry.eventId,
            eventId: entry.eventId,
            day: entry.day,
          });
        }
      }
      if (state.runEnd !== previous.runEnd && state.runEnd) {
        recordTelemetry("run-end", { reason: state.runEnd });
      }
    });
    const onError = (event: ErrorEvent) =>
      recordTelemetry("error", {
        message: event.message,
        file: event.filename,
        line: event.lineno,
      });
    const onRejection = (event: PromiseRejectionEvent) =>
      recordTelemetry("rejection", { reason: String(event.reason) });
    const onLost = () => recordTelemetry("webgl-lost", {});
    const onRestored = () => recordTelemetry("webgl-restored", {});
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("webglcontextlost", onLost);
    window.addEventListener("webglcontextrestored", onRestored);
    let observer: PerformanceObserver | null = null;
    if (PerformanceObserver.supportedEntryTypes?.includes("longtask")) {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          recordTelemetry("perf", { longTaskMs: Math.round(entry.duration) });
        }
      });
      try {
        observer.observe({ entryTypes: ["longtask"] });
      } catch {
        observer = null;
      }
    }
    return () => {
      unsubscribe();
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("webglcontextrestored", onRestored);
      observer?.disconnect();
      delete window.__telemetry;
    };
  }, []);
}
