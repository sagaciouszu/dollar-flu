import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";

/**
 * One ISAC line when the condition ladder changes rung. It is the quiet
 * sibling of the collapse banner: the banner owns imminent and collapsed,
 * this owns every other transition, and it never repeats within a day.
 */
export function SystemCallout() {
  const callout = useSandbox((s) => s.lastCallout);
  const reduced = useReducedMotion();
  if (!callout) return null;
  return (
    <div
      key={callout.day}
      className={cn(
        "flex min-w-0 items-center gap-2 border-b border-dotted border-border px-2.5 py-0.5 font-data text-xs uppercase tracking-[0.14em]",
        reduced ? null : "kit-anim-flicker beat-callout",
        callout.tone === "danger"
          ? "text-destructive"
          : callout.tone === "warning"
            ? "text-warning"
            : "text-muted-foreground",
      )}
    >
      <span aria-hidden="true">
        {callout.tone === "danger" ? "■" : callout.tone === "warning" ? "▲" : "●"}
      </span>
      <span className="min-w-0 truncate">{callout.text}</span>
    </div>
  );
}
