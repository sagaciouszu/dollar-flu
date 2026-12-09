import { SlidersHorizontal } from "lucide-react";
import { ControlTabs } from "@/components/sandbox/ControlTabs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ControlsDialog() {
  return (
    <Dialog>
      <DialogTrigger render={<Button size="sm" variant="ghost" aria-label="Sandbox controls" />}>
        <SlidersHorizontal aria-hidden="true" />
        <span className="hidden sm:inline">Controls</span>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Sandbox Controls</DialogTitle>
          <DialogDescription>
            Outbreak parameters, agency response and share seeds. Changing a parameter restarts the
            run from day 0.
          </DialogDescription>
        </DialogHeader>
        <ControlTabs />
      </DialogContent>
    </Dialog>
  );
}
