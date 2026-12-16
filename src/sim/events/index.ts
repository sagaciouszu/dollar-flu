import { AMBIENT_EVENTS } from "./ambient";
import { DARK_ZONE_EVENTS } from "./dark-zone";
import { DECISION_EVENTS } from "./decisions";
import { MIRROR_EVENTS } from "./mirror";
import type { EventDef } from "./runtime";
import { SPINE_EVENTS } from "./spine";
import { UTILITY_EVENTS } from "./utilities";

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
  ...DARK_ZONE_EVENTS,
  ...UTILITY_EVENTS,
];
const byId = new Map(REGISTRY.map((def) => [def.id, def]));

const EVENT_ORDER: readonly string[] = [
  "cordon-line",
  "cordon-water",
  "dark-zone-declaration",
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
  "cash-pressure-hoarding",
  "cash-pressure-run",
  "cash-pressure-eased",
  "atm-shortage",
  "bank-failure",
  "deposit-guarantee",
  "subway-cut",
  "guard-deployed",
  "vaccine-sites",
  "global-vaccine-race",
  "vaccine-production-ramp",
  "pandemic-burnout",
  "protest",
  "confidence-falters",
  "civil-order-watch",
  "civil-unrest",
  "grid-warning",
  "heat-warning",
  "water-warning",
  "power-crisis",
  "heating-crisis",
  "plumbing-crisis",
  "grid-restored",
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
  "vaccination-queue",
  "shipping-manifest",
  "cera-field-memo",
];

const orderedIds = new Set(EVENT_ORDER);
const ordered = EVENT_ORDER.map((id) => {
  const def = byId.get(id);
  if (!def) throw new Error("missing event definition: " + id);
  return def;
});
const appended = REGISTRY.filter((def) => !orderedIds.has(def.id));

export const DEFAULT_EVENTS: EventDef[] = [...ordered, ...appended];
