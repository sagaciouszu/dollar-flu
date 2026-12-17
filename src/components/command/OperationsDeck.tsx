import { lazy, Suspense, useRef, useState } from "react";
import { AboutDialog } from "@/components/sandbox/AboutDialog";

const ComparePanel = lazy(() =>
  import("@/components/sandbox/ComparePanel").then((module) => ({ default: module.ComparePanel })),
);

import { DebugDialog } from "@/components/sandbox/DebugDialog";
import { MoreHorizontal } from "@/components/shd/icons";
import { BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { eventKey } from "@/lib/event-key";
import { directiveById } from "@/sim/directives";
import { useSandbox } from "@/store/sandbox";

/**
 * The run menu: the dialogs that used to live in the dashboard header. It sits
 * in the operations deck, the one strip that always carries it.
 */
export function RunMenu({ label }: { label?: string } = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const launchingRef = useRef(false);
  const runEnd = useSandbox((s) => s.runEnd);
  const openVerdict = useSandbox((s) => s.openVerdict);
  const openArchive = useSandbox((s) => s.openArchive);
  const openBriefing = useSandbox((s) => s.openBriefing);
  const abandonRun = useSandbox((s) => s.abandonRun);
  const launch = (action: () => void) => {
    launchingRef.current = true;
    setMenuOpen(false);
    setTimeout(action, 0);
  };
  return (
    <DropdownMenu
      open={menuOpen}
      onOpenChange={(open) => {
        setMenuOpen(open);
        if (open) launchingRef.current = false;
      }}
    >
      <DropdownMenuTrigger
        render={
          label ? (
            <BracketButton variant="ghost" size="sm" aria-label="Run menu" />
          ) : (
            <Button size="icon" variant="ghost" aria-label="Run menu" />
          )
        }
      >
        {label ?? <MoreHorizontal aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex flex-col gap-1 p-1"
        // When an item opens a dialog, let the dialog own focus instead of
        // restoring it to the (now hidden) menu item.
        finalFocus={() => (launchingRef.current ? null : true)}
      >
        {runEnd === null ? (
          <DropdownMenuItem onClick={() => launch(abandonRun)}>Abandon run</DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => launch(openVerdict)}>Run verdict</DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => launch(openBriefing)}>Field briefing</DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => openArchive())}>Archive</DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setCompareOpen(true))}>
          Compare runs
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setAboutOpen(true))}>
          About the model
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(() => setDebugOpen(true))}>
          Debug log
        </DropdownMenuItem>
      </DropdownMenuContent>
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
      <DebugDialog open={debugOpen} onOpenChange={setDebugOpen} />
      <TerminalDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        title="COMPARE RUNS"
        subtitle="Two scenarios, one seed: what the response changed"
        className="max-w-4xl"
      >
        {compareOpen && (
          <Suspense fallback={null}>
            <ComparePanel />
          </Suspense>
        )}
      </TerminalDialog>
    </DropdownMenu>
  );
}

/**
 * The operations deck: one hairline strip between the board and the keycaps,
 * holding only the keycap hints for the open file's orders and the run menu.
 * It is a strip, never a card - the deck adds no fill.
 */
export function OperationsDeck() {
  const level = useSandbox((s) => s.level);
  const events = useSandbox((s) => s.events);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const event = events.find((entry) => eventKey(entry) === dossierEvent);
  // The world level is intelligence only: the deck offers no orders there.
  const world = level === 0 || event?.level === 0;
  const actions = world ? [] : (event?.actions ?? []).slice(0, 3);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 px-1 py-1">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 font-data text-xs uppercase tracking-[0.14em] text-primary">
        {actions.map((id, index) => (
          <span key={id} className="flex items-center gap-1">
            <Keycap>{String(index + 1)}</Keycap>
            <span>{directiveById(id).label}</span>
          </span>
        ))}
      </div>
      <div className="ml-auto shrink-0">
        <RunMenu />
      </div>
    </div>
  );
}
