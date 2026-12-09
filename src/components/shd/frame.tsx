import type { ComponentProps } from "react";
import { Panel } from "@/components/shd/Panel";
import { cn } from "@/lib/utils";

interface FrameProps extends ComponentProps<"div"> {
  /** Panels sit flush against each other instead of stacking with gaps. */
  stacked?: boolean;
  /** Drop the outer padding so the panel fills the frame edge to edge. */
  dense?: boolean;
  /** Accepted for API compatibility with the old ReUI frame; no effect. */
  variant?: "default" | "inverse" | "ghost";
  spacing?: "xs" | "sm" | "default" | "lg";
}

/**
 * The SHD section frame - a bracketed panel with a terminal header bar.
 * A drop-in replacement for the ReUI Frame at the call sites the product uses.
 */
export function Frame({ className, stacked, dense, variant, spacing, ...props }: FrameProps) {
  void variant;
  void spacing;
  return (
    <Panel
      className={cn("flex flex-col", stacked && "gap-0", dense ? "p-0" : "p-1", className)}
      {...props}
    />
  );
}

export function FrameHeader({ className, ...props }: ComponentProps<"header">) {
  return <header className={cn("shd-header flex flex-col px-3 py-1.5", className)} {...props} />;
}

export function FramePanel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative grow overflow-hidden border border-border/50 bg-card/60 p-3",
        className,
      )}
      {...props}
    />
  );
}
