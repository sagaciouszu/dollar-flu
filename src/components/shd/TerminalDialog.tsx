import type { ReactNode } from "react";
import { TickRule } from "@/components/shd/TickRule";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface TerminalDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional trigger element for uncontrolled use. */
  trigger?: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}

/**
 * The SHD overlay: a square terminal pane with a prompt-glyph header and a tick
 * rule, built on the existing Base UI Dialog so focus management, Escape and
 * stacking behaviour stay exactly as they were.
 */
export function TerminalDialog({
  open,
  onOpenChange,
  trigger,
  title,
  subtitle,
  children,
  className,
}: TerminalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger}
      <DialogContent
        className={cn(
          "shd-dialog max-h-[85vh] gap-0 overflow-y-auto rounded-none border-border/70 bg-card/95 p-0 sm:max-w-2xl",
          className,
        )}
      >
        <div className="shd-header flex items-center gap-2 border-b border-border/60 px-3 py-2 pr-10">
          <span className="font-data text-xs text-primary" aria-hidden="true">
            ▸
          </span>
          <DialogTitle className="font-display text-sm font-semibold uppercase tracking-wide">
            {title}
          </DialogTitle>
          <TickRule className="min-w-2 flex-1" />
        </div>
        {subtitle && (
          <DialogDescription className="px-3 pt-2 font-data text-xs uppercase tracking-widest text-muted-foreground">
            {subtitle}
          </DialogDescription>
        )}
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 py-3">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
