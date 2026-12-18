import { Dialog } from "@base-ui/react/dialog";
import { type ReactNode, useRef } from "react";
import { cn } from "@/lib/utils";
import { Keycap } from "./Keycap";
import { TickRule } from "./TickRule";

export interface TerminalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * Extra classes for the popup element only (not the backdrop). Merged after
   * the popup defaults via cn/tailwind-merge, so they can override layout
   * (position, size, transform) as well as chrome - callers own the result.
   */
  className?: string;
}

/**
 * The kit's terminal modal: a square SHD pane with a prompt header and tick
 * rule, built on the Base UI Dialog primitive so focus, Escape and stacking
 * stay the library's.
 */
export function TerminalDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  footer,
  className,
}: TerminalDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="kit-anim-fade-in fixed inset-0 z-50 bg-black/40 supports-backdrop-filter:backdrop-blur-xs" />
        <Dialog.Popup
          initialFocus={closeRef}
          className={cn(
            "kit-anim-fade-in fixed top-1/2 left-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col border border-border/70 bg-card/95 text-sm outline-none",
            className,
          )}
        >
          <div className="shd-header flex items-center gap-2 border-b border-border/60 px-3 py-2 pr-16">
            <span className="font-data text-xs text-primary" aria-hidden="true">
              ▸
            </span>
            <Dialog.Title className="hud-title text-sm font-semibold">{title}</Dialog.Title>
            <TickRule className="min-w-2 flex-1" />
          </div>
          {subtitle && (
            <Dialog.Description className="hud-meta hud-meta-sub px-3 pt-2">
              {subtitle}
            </Dialog.Description>
          )}
          <div
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the body scrolls, so keyboard users must be able to reach it (axe scrollable-region-focusable)
            tabIndex={0}
          >
            {children}
          </div>
          {footer && (
            <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2">
              {footer}
            </div>
          )}
          <div className="absolute top-2 right-2 flex items-center gap-1.5">
            <Keycap className="border-border/60 text-muted-foreground">ESC</Keycap>
            <Dialog.Close
              ref={closeRef}
              aria-label="Close"
              className="text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              ✕
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
