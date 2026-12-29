import { useMemo } from "react";
import { previewDirective, rtPreview } from "@/lib/choice";
import { type ConditionState, conditionOf } from "@/lib/condition";
import { eventKey } from "@/lib/event-key";
import { type GuardLedger, guardLedger } from "@/lib/guard-ledger";
import { directiveById, directiveCost, severityForDirective } from "@/sim/directives";
import { epiTotal } from "@/sim/disease";
import { activeModifiers } from "@/sim/interventions";
import { STRAIN_DECAY_PER_DAY, strainPerDay } from "@/sim/severity";
import type { DirectiveId } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useSituationReadout } from "./ConditionInstrument";

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const pct = (value: number): string => `${Math.round(value * 100)}%`;

/**
 * The shared-instrument projection: the selected order's Rt, trust and strain
 * priced on the same instruments that carry the live outbreak, plus one
 * before -> after line. It reads the live run and never advances it.
 */
export interface OrderProjection {
  orderId: DirectiveId | null;
  label: string | null;
  permanent: boolean;
  rtBefore: number | null;
  rtAfter: number | null;
  governmentBefore: number;
  governmentAfter: number;
  publicHealthBefore: number;
  publicHealthAfter: number;
  /** Which trust reservoir the order draws on, if any. */
  trustTarget: "government" | "publicHealth" | null;
  strainBefore: number;
  strainAfter: number;
  /** Strain in 30 days if the order keeps running: the daily severity accrual, net of decay. */
  strainAfter30d: number | null;
  conditionBefore: ConditionState;
  conditionAfter: ConditionState | null;
  /**
   * The three-line Guard ledger (now / after / foreclosed) for a Guard order.
   * Null for every other order: only the Guard changes what the desk may do
   * next, so only the Guard owes an account of it.
   */
  ledger: GuardLedger | null;
  line: string | null;
  trustDeltaBefore: number | null;
  trustDeltaAfter: number | null;
  strainDeltaBefore: number | null;
  strainDeltaAfter: number | null;
  conditionDeltaBefore: ConditionState;
  conditionDeltaAfter: ConditionState | null;
}

export function useOrderProjection(): OrderProjection {
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const selectedOrder = useSandbox((s) => s.selectedOrder);
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const engine = useSandbox((s) => s.engine);
  const resolutions = useSandbox((s) => s.resolutions);
  const readout = useSituationReadout();

  return useMemo(() => {
    const event = dossierEvent
      ? events.find((entry) => eventKey(entry) === dossierEvent)
      : undefined;
    const actions = event?.actions ?? [];
    const orderId = actions.find((id) => id === selectedOrder) ?? actions[0] ?? null;
    const base = {
      orderId,
      label: null,
      permanent: false,
      rtBefore: null,
      rtAfter: null,
      governmentBefore: readout.trustGovernment,
      governmentAfter: readout.trustGovernment,
      publicHealthBefore: readout.trustPublicHealth,
      publicHealthAfter: readout.trustPublicHealth,
      trustTarget: null,
      strainBefore: readout.strain,
      strainAfter: readout.strain,
      strainAfter30d: null,
      conditionBefore: readout.condition,
      conditionAfter: null,
      ledger: null,
      line: null,
      trustDeltaBefore: null,
      trustDeltaAfter: null,
      strainDeltaBefore: null,
      strainDeltaAfter: null,
      conditionDeltaBefore: readout.condition,
      conditionDeltaAfter: null,
    } satisfies OrderProjection;
    const resolved = event !== undefined && resolutions.some((r) => r.eventId === event.id);
    if (orderId === null || resolved) return base;

    const directive = directiveById(orderId);
    const preview = previewDirective(orderId, config);
    const cost = directiveCost(directive);
    const target = cost.trustTarget ?? directive.trustTarget ?? "government";
    const governmentAfter =
      target === "government"
        ? clamp01(readout.trustGovernment - (cost.trust ?? 0))
        : readout.trustGovernment;
    const publicHealthAfter =
      target === "publicHealth"
        ? clamp01(readout.trustPublicHealth - (cost.trust ?? 0))
        : readout.trustPublicHealth;
    const strainAfter = Math.min(100, Math.max(0, readout.strain + (cost.strain ?? 0)));
    // A standing order keeps charging every day: its severity profile adds
    // strain daily while the run's flat decay takes 0.25 back. The immediate
    // delta alone would show a tenth of what a month costs.
    const severity = severityForDirective(directive);
    const dailyStrain = severity ? strainPerDay({ severity }) : 0;
    const strainAfter30d =
      dailyStrain > 0
        ? Math.min(
            100,
            Math.max(0, strainAfter + 30 * Math.max(0, dailyStrain - STRAIN_DECAY_PER_DAY)),
          )
        : null;

    const world = engine.aggregate("WORLD");
    const rt = rtPreview(orderId, config, day, world, epiTotal(world));
    const conditionAfter = conditionOf({
      hospitalLoad: readout.hospitalLoad,
      trustGovernment: governmentAfter,
      trustPublicHealth: publicHealthAfter,
      strain: strainAfter,
      deaths: readout.deaths,
      deathsYesterday: readout.deathsYesterday,
      loadYesterday: readout.loadYesterday,
    });

    const ledger = guardLedger({
      directiveId: orderId,
      trustGovernment: readout.trustGovernment,
      trustPublicHealth: readout.trustPublicHealth,
      strain: readout.strain,
      activeShare: readout.activeShare,
      guardStrength: activeModifiers(config, day).guardDeployment ?? 0,
    });

    const parts: string[] = [];
    if (rt) parts.push(`Rt ${rt.before.toFixed(2)} → ${rt.after.toFixed(2)}`);
    if (target === "government" && governmentAfter !== readout.trustGovernment) {
      parts.push(`GOV TRUST ${pct(readout.trustGovernment)} → ${pct(governmentAfter)}`);
    }
    if (target === "publicHealth" && publicHealthAfter !== readout.trustPublicHealth) {
      parts.push(`PH TRUST ${pct(readout.trustPublicHealth)} → ${pct(publicHealthAfter)}`);
    }
    if (strainAfter !== readout.strain) {
      parts.push(`STRAIN ${Math.round(readout.strain)} → ${Math.round(strainAfter)}`);
    }
    if (conditionAfter.label !== readout.condition.label) {
      parts.push(`CONDITION ${readout.condition.label} → ${conditionAfter.label}`);
    }

    return {
      ...base,
      label: preview.label,
      permanent: preview.permanent,
      rtBefore: rt?.before ?? null,
      rtAfter: rt?.after ?? null,
      trustTarget: target,
      governmentAfter,
      publicHealthAfter,
      strainAfter,
      strainAfter30d,
      conditionAfter,
      ledger,
      line: parts.length > 0 ? parts.join(" · ") : null,
      trustDeltaBefore: base.trustDeltaBefore,
      trustDeltaAfter: base.trustDeltaAfter,
      strainDeltaBefore: base.strainDeltaBefore,
      strainDeltaAfter: base.strainDeltaAfter,
      conditionDeltaBefore: base.conditionDeltaBefore,
      conditionDeltaAfter: base.conditionDeltaAfter,
    };
  }, [dossierEvent, events, selectedOrder, config, day, engine, resolutions, readout]);
}
