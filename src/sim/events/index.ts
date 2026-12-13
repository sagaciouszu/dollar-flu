import { AMBIENT_EVENTS } from "./ambient";
import { DECISION_EVENTS } from "./decisions";
import { MIRROR_EVENTS } from "./mirror";
import type { EventDef } from "./runtime";
import { SPINE_EVENTS } from "./spine";

export {
  ACT_LABELS,
  type EventContext,
  type EventDef,
  type EventMemory,
  evaluateEvents,
} from "./runtime";

const REGISTRY: EventDef[] = [
  ...SPINE_EVENTS,
  ...MIRROR_EVENTS,
  ...AMBIENT_EVENTS,
  ...DECISION_EVENTS,
];
const byId = new Map(REGISTRY.map((def) => [def.id, def]));

const EVENT_ORDER: readonly string[] = [
  "cordon-line",
  "cordon-water",
  "morgue-cold",
  "morgue-families",
  "school-term",
  "school-memorial",
  "transit-union",
  "morgue-union",
  "blame-nurse",
  "blame-market",
  "court-order",
  "court-appeal",
  "press-brief",
  "press-embargo",
  "neighbour-door",
  "neighbour-block",
  "intro-briefing",
  "intake-note",
  "index-cluster",
  "er-first-surge",
  "first-measure",
  "first-death",
  "cash-traceback",
  "tv-segment",
  "hospital-corridor",
  "building-list",
  "orthopox-id",
  "hotline-log",
  "exported-case",
  "oxygen-count",
  "er-surge",
  "nyc-emergency",
  "schools-closed",
  "nyc-hospitals-full",
  "airports-closed",
  "us-first-cases",
  "us-emergency",
  "shd-activated",
  "vaccine-release",
  "ring-vax",
  "mass-vax",
  "inoculation-mandate",
  "us-hospitals-full",
  "us-100k-deaths",
  "us-1m-deaths",
  "second-wave",
  "pandemic-first-export",
  "pandemic-pheic",
  "pandemic-declared",
  "pandemic-global-vaccine",
  "pandemic-1m-deaths",
  "pandemic-10m-deaths",
  "bank-run",
  "cash-hoarding",
  "cash-pressure-hoarding",
  "cash-pressure-run",
  "cash-pressure-eased",
  "atm-shortage",
  "bank-failure",
  "deposit-guarantee",
  "subway-cut",
  "unrest",
  "guard-deployed",
  "vaccine-sites",
  "global-vaccine-race",
  "vaccine-production-ramp",
  "pandemic-burnout",
  "protest",
  "confidence-falters",
  "civil-order-watch",
  "civil-unrest",
  "occupied-city",
  "unrest-unanswered",
  "riot-band",
  "pacification-holds",
  "checkpoint-incident",
  "court-invalidation",
  "protest-unrest",
  "misinformation-wave",
  "vaccine-safety-shock",
  "vaccine-trial-failure",
  "vaccine-fallout",
  "vaccine-retrial-offer",
  "retrial-unclaimed",
  "vaccine-retrial-result",
  "vaccine-retrial-success",
  "travel-rebound",
  "radio-call-in",
  "banker-memo",
  "teacher-diary",
  "rumour-chain",
  "rumour-correction",
  "court-filing",
  "court-ruling",
  "vaccination-queue",
  "shipping-manifest",
  "cera-field-memo",
];

/**
 * The ambient event programme. `act` places each beat in the run's six-act
 * pacing (Emergence 0, Detection 1, First wave 2, Strain 3, Second wave 4,
 * Endgame 5); `voice` names the register of the body, and `attribution` the
 * in-world source whenever the copy runs longer than an ISAC broadcast (two
 * sentences, twenty words). ISAC bodies stay clipped; long copy belongs to a
 * handler, an analyst or a document.
 */
const orderedIds = new Set(EVENT_ORDER);
const ordered = EVENT_ORDER.map((id) => {
  const def = byId.get(id);
  if (!def) throw new Error("missing event definition: " + id);
  return def;
});
const appended = REGISTRY.filter((def) => !orderedIds.has(def.id));

export const DEFAULT_EVENTS: EventDef[] = [...ordered, ...appended];
