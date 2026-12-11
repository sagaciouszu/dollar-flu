import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface KeycapProps {
  children: string;
  label?: string;
  className?: string;
}

/**
 * Kit keycap: a bordered mono <kbd> for one key. With a label it renders
 * the keycap plus its action label, the grammar of the bottom key strip.
 */
export function Keycap({ children, label, className }: KeycapProps) {
  const key = (
    <kbd className={cn("border border-border px-1 font-data text-xs text-foreground", className)}>
      {children}
    </kbd>
  );
  if (!label) return key;
  return (
    <span className="inline-flex items-center gap-1.5">
      {key}
      <span>{label}</span>
    </span>
  );
}

interface KeycapBarProps {
  items: Array<{ key: string; label: string }>;
  trailing?: ReactNode;
  className?: string;
}

/**
 * The persistent bottom key strip: every action with its key hint, and an
 * optional trailing slot pinned to the right edge. Presentation only - the
 * caller owns placement (and any responsive hiding).
 */
export function KeycapBar({ items, trailing, className }: KeycapBarProps) {
  return (
    <footer
      className={cn("hud-meta hud-meta-sub flex flex-wrap items-center gap-x-4 gap-y-2", className)}
    >
      {items.map((item) => (
        <Keycap key={item.key} label={item.label}>
          {item.key}
        </Keycap>
      ))}
      {trailing && <div className="ml-auto flex items-center gap-2">{trailing}</div>}
    </footer>
  );
}
