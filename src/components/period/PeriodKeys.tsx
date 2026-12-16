import type { ReactNode } from "react";
import { useFileNav } from "@/components/command/useFileNav";
import { appConfig } from "@/config/app";
import { keybindsFor } from "@/lib/keybinds";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { pad3 } from "./periodChrome";

/**
 * The key footer: the one keybind list the app already speaks, plus the run
 * menu and settings triggers on the right so no control is lost with the old
 * bar. It never invents a shortcut the app does not listen for.
 */
export function PeriodKeys({ trailing }: { trailing?: ReactNode }) {
  const selected = useSandbox((s) => s.selectedPatch);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const runEnd = useSandbox((s) => s.runEnd);
  const day = useSandbox((s) => s.day);
  const nav = useFileNav();
  const open = dossierEvent
    ? events.find((entry) => (entry.repeatKey ?? entry.id) === dossierEvent)
    : undefined;
  const keys = keybindsFor({
    mapFocused: false,
    selected,
    hasOrders: (open?.actions?.length ?? 0) > 0,
    canRewind: runEnd !== null,
    reviewing: nav.behind,
  });
  return (
    <footer className="op-keys">
      {keys.map((keybind) => (
        <span className="grp" key={keybind.key + keybind.label}>
          <kbd className="op-kbd">{keybind.key}</kbd>
          {keybind.label}
        </span>
      ))}
      <span className="op-keys-right">
        <b>SHD-7</b> · D{pad3(day)} / D{HORIZON_DAYS} ·{" "}
        <a
          href={`${appConfig.repoUrl}/commit/${__GIT_COMMIT__.replace(/\+$/, "")}`}
          target="_blank"
          rel="noreferrer"
        >
          v{appConfig.version}
        </a>
      </span>
      {trailing && <span className="op-keys-trail">{trailing}</span>}
    </footer>
  );
}
