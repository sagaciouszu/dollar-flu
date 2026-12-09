import { SlidersHorizontal } from "lucide-react";
import { ControlTabs } from "@/components/sandbox/ControlTabs";
import { TerminalDialog } from "@/components/shd/TerminalDialog";
import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";

export function ControlsDialog() {
  return (
    <TerminalDialog
      trigger={
        <DialogTrigger render={<Button size="sm" variant="ghost" aria-label="Sandbox controls" />}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="hidden sm:inline">Controls</span>
        </DialogTrigger>
      }
      title="Sandbox Controls"
      subtitle="Outbreak parameters, agency response and share seeds. Changing a parameter restarts the run from day 0."
    >
      <ControlTabs />
    </TerminalDialog>
  );
}
