import type { ReactNode } from "react";
import { useFileNav } from "@/components/command/useFileNav";
import { appConfig } from "@/config/app";
import { keybindsFor } from "@/lib/keybinds";
import { useSandbox } from "@/store/sandbox";

/**
 * The key footer: the one keybind list the app already speaks, minus the
 * order keys while a file is open (rows and issue bar teach those in place),
 * plus the run menu and settings triggers on the right so no control is
 * lost with the old bar. It never invents a shortcut the app does not listen for.
 */
export function PeriodKeys({ trailing }: { trailing?: ReactNode }) {
  const selected = useSandbox((s) => s.selectedPatch);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const runEnd = useSandbox((s) => s.runEnd);
  const playing = useSandbox((s) => s.playing);
  const nav = useFileNav();
  const open = dossierEvent
    ? events.find((entry) => (entry.repeatKey ?? entry.id) === dossierEvent)
    : undefined;
  const hasOrders = (open?.actions?.length ?? 0) > 0;
  // While a file is open the ladder rows carry their digits and the issue
  // bar carries ENTER/HOLD, so the footer drops its duplicate order keys
  // (centralized 26 Dec). The keycap sheet still lists every bind.
  const keys = keybindsFor({
    mapFocused: false,
    selected,
    hasOrders,
    canRewind: runEnd !== null,
    reviewing: nav.behind,
    playing,
  }).filter((keybind) => !(hasOrders && ["1-3", "ENTER", "0"].includes(keybind.key)));
  return (
    <footer className="op-keys">
      {keys.map((keybind) => (
        <span className={`grp${keybind.wide ? " wide" : ""}`} key={keybind.key + keybind.label}>
          <kbd className="op-kbd">{keybind.key}</kbd>
          {keybind.label}
        </span>
      ))}
      <span className="op-keys-right">
        <b>SHD-7</b> ·{" "}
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
