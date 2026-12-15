import type { ConditionState } from "@/lib/condition";
import { cn } from "@/lib/utils";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

const LEVERS = "SURGE BEDS, FLATTEN CONTACTS";

/**
 * One static line above the map when the run is about to fail (or has).
 * role="status" announces it once per change, never as a flashing loop, and
 * the tone always travels with the condition word and glyph.
 */
export function CollapseBanner({ condition }: { condition?: ConditionState }) {
  if (condition) return <CollapseBannerContent condition={condition} />;
  return <LiveCollapseBanner />;
}

function LiveCollapseBanner() {
  const day = useSandbox((s) => s.day);
  const { condition } = useSituationReadout();
  // Keying by day remounts the live region once per day, so role="status"
  // announces the collapse state at most once a day instead of on every render.
  return <CollapseBannerContent key={day} condition={condition} />;
}

function CollapseBannerContent({ condition }: { condition: ConditionState }) {
  if (condition.id !== "imminent" && condition.id !== "collapsed") return null;
  const cause = condition.cause ?? "SYSTEM CAPACITY";
  const days = condition.daysToFailure;
  const detail =
    condition.id === "imminent" && days !== null
      ? `${cause} IN ${days} ${days === 1 ? "DAY" : "DAYS"}`
      : `${cause} EXCEEDED`;
  return (
    <div
      role="status"
      data-condition={condition.id}
      className={cn(
        "kit-anim-enter flex min-w-0 items-center gap-2 border-l-2 px-2 py-0.5 font-data text-xs uppercase tracking-[0.14em]",
        condition.tone === "danger"
          ? "border-destructive/70 text-destructive"
          : condition.tone === "warning"
            ? "border-warning/70 text-warning"
            : "border-border text-foreground",
      )}
    >
      <span aria-hidden="true" className="shrink-0 text-sm leading-none">
        {condition.glyph}
      </span>
      <span className="min-w-0 truncate">{`${condition.label} // ${detail}${condition.id === "imminent" ? ` // ${LEVERS}` : " // VERDICT OPEN"}`}</span>
    </div>
  );
}
