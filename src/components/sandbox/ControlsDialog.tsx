import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { ControlTabs } from "@/components/sandbox/ControlTabs";
import { BracketButton, TerminalDialog } from "@/components/shd/kit";

export function ControlsDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <BracketButton
        variant="ghost"
        size="sm"
        aria-label="Sandbox controls"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="hidden sm:inline">Controls</span>
      </BracketButton>
      <TerminalDialog
        open={open}
        onOpenChange={setOpen}
        title="Sandbox Controls"
        subtitle="Outbreak parameters, agency response and share seeds. Changing a parameter restarts the run from day 0."
      >
        <ControlTabs />
      </TerminalDialog>
    </>
  );
}
