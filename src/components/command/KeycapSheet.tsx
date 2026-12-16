import { BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { eventKey } from "@/lib/event-key";
import { keybindsFor } from "@/lib/keybinds";
import { useSandbox } from "@/store/sandbox";
import { useFileNav } from "./useFileNav";

/**
 * The keycap sheet for widths where the footer is hidden: the same keybinds,
 * in a dialog, reached by one visible "?" control.
 */
export function KeycapSheet({ mapFocused }: { mapFocused: boolean }) {
  const open = useSandbox((s) => s.keycapSheetOpen);
  const setOpen = useSandbox((s) => s.setKeycapSheetOpen);
  const selected = useSandbox((s) => s.selectedPatch);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const runEnd = useSandbox((s) => s.runEnd);
  const playing = useSandbox((s) => s.playing);
  const nav = useFileNav();
  const dossier = dossierEvent
    ? events.find((entry) => eventKey(entry) === dossierEvent)
    : undefined;
  const items = keybindsFor({
    mapFocused,
    selected,
    hasOrders: (dossier?.actions?.length ?? 0) > 0,
    canRewind: runEnd !== null,
    reviewing: nav.behind,
    playing,
  });
  return (
    <>
      <BracketButton
        variant="ghost"
        size="sm"
        className="sm:hidden"
        aria-label="Keyboard shortcuts"
        onClick={() => setOpen(true)}
      >
        ?
      </BracketButton>
      <TerminalDialog
        open={open}
        onOpenChange={setOpen}
        title="KEYBINDS"
        subtitle="The same keys the footer shows on a wide screen"
      >
        <ul className="flex flex-col">
          {items.map((item) => (
            <li
              key={item.key + item.label}
              className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 last:border-b-0"
            >
              <span className="hud-meta text-foreground">{item.label}</span>
              <Keycap>{item.key}</Keycap>
            </li>
          ))}
        </ul>
      </TerminalDialog>
    </>
  );
}
