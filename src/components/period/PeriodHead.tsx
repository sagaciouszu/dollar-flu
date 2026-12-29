import { CheckIcon, OctagonXIcon, TriangleAlertIcon } from "@/components/shd/icons";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { TimeInstrument } from "./TimeInstrument";
import { useOpenUnissued } from "./useOpenUnissued";

export function conditionLevel(id: string): "holding" | "strained" | "critical" {
  if (id === "stable") return "holding";
  if (id === "strained") return "strained";
  return "critical";
}

export function ConditionGlyph({ level }: { level: "holding" | "strained" | "critical" }) {
  if (level === "holding") return <CheckIcon className="op-ico" aria-hidden="true" />;
  if (level === "critical") return <OctagonXIcon className="op-ico" aria-hidden="true" />;
  return <TriangleAlertIcon className="op-ico" aria-hidden="true" />;
}

/**
 * The mast: who is on the line, the run's identity, the year instrument and
 * the one control that moves the watch. It is a document head, not a toolbar:
 * no panels, no fills, a single rule under it.
 */
export function PeriodHead() {
  const walk = useWatch((s) => s.walk);
  const runEnd = useSandbox((s) => s.runEnd);
  const openUnissued = useOpenUnissued();
  return (
    <header className="q-mast">
      <span className="q-brand">
        <b>City Emergency</b><i aria-hidden="true">{" // "}</i>ISAC
      </span>
      <span className="q-ident">DOLLAR FLU · NEW YORK CITY · P1</span>
      <TimeInstrument />
      <button
        className="q-act"
        type="button"
        disabled={openUnissued || runEnd !== null}
        aria-keyshortcuts="Space"
        aria-label="Advance to the earliest owed thing"
        onClick={walk}
      >
        Advance
      </button>
    </header>
  );
}
