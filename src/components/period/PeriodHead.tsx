import { useSituationReadout } from "@/components/command/ConditionInstrument";
import { CheckIcon, OctagonXIcon, TriangleAlertIcon } from "@/components/shd/icons";
import { HORIZON_DAYS } from "@/sim/interventions";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { pad2, pad3 } from "./periodChrome";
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
 * The ICS head: who is on the line, which operational period is running,
 * the condition, the hour stamp and the advance control. Advance walks the
 * watch to the earliest owed thing, ticking the days between.
 */
export function PeriodHead() {
  const day = useSandbox((s) => s.day);
  const hour = useWatch((s) => s.hour);
  const walk = useWatch((s) => s.walk);
  const runEnd = useSandbox((s) => s.runEnd);
  const { condition } = useSituationReadout();
  const openUnissued = useOpenUnissued();
  const level = conditionLevel(condition.id);
  const period = day * 2 + (hour >= 12 ? 1 : 0) + 1;
  const window = hour < 12 ? "07:00-19:00" : "19:00-07:00";
  const dop = day + 1;
  return (
    <header className="op-bar">
      <div className="op-brand">
        <span className="op-brand-mark" aria-hidden="true">
          SHD
        </span>
        <div className="op-brand-txt">
          <span className="op-brand-sys">SHD {"//"} ISAC</span>
          <span className="op-brand-sub">
            NYC DOHMH · SITUATION UNIT · GOTHAM CENTER · LONG ISLAND CITY
          </span>
        </div>
      </div>
      <div className="op-period">
        <span className="op-period-k">Operational period</span>
        <span className="op-period-v">{pad2(period)}</span>
        <span className="op-period-w">{window}</span>
        <span className="op-period-d">
          DAY <b>{pad3(day)}</b> · DOP <b>{pad3(dop)}</b>
        </span>
      </div>
      <div className="op-bar-right">
        <div className="op-condition" data-level={level}>
          <ConditionGlyph level={level} />
          <span>{condition.label}</span>
        </div>
        <div className="op-clock">{pad2(hour)}:00</div>
        <button
          className="op-advance"
          type="button"
          disabled={openUnissued || runEnd !== null}
          aria-keyshortcuts="Space"
          aria-label="Advance to the earliest owed thing"
          onClick={walk}
        >
          <span>Advance</span>
          <kbd className="op-kbd">SPACE</kbd>
        </button>
      </div>
    </header>
  );
}

export function periodProgress(day: number): number {
  return Math.max(0, Math.min(1, day / HORIZON_DAYS));
}
