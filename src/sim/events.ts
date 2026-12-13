import { unrestOf } from "@/lib/unrest";
import { type CashPressure, cashPressure, cashRelieved } from "@/sim/money";
import { DEFAULT_TRUST } from "@/sim/resources";
import type {
  ActId,
  DirectiveId,
  EventEffects,
  EventNature,
  EventRecord,
  EventSeverity,
  EventStat,
  EventVoice,
  Intervention,
  InterventionKind,
  Level,
  PatchEpi,
  PatchId,
  PatchTree,
} from "@/sim/types";

export interface EventContext {
  day: number;
  tree: PatchTree;
  aggregate: (id: PatchId) => PatchEpi;
  capacity: (id: PatchId) => number;
  interventions: ReadonlySet<InterventionKind>;
  strain?: number;
  trustGovernment?: number;
  trustPublicHealth?: number;
  entries?: Intervention[];
  vaccineReleased?: boolean;
  vaccineEfficacy?: number;
  worldActiveDelta?: number;
  worldActiveCasesFalling?: boolean;
  recentlyEndedEntries?: Intervention[];
}

export interface EventDef {
  id: string;
  level: Level;
  patch?: PatchId;
  poi?: string;
  title: string;
  body: string;
  severity: EventSeverity;
  requires?: string[];
  when?: (ctx: EventContext) => boolean;
  atDay?: number;
  /**
   * Earliest day this event may fire, independent of state: a story floor for
   * lab work, declarations and exports that take days even when the condition
   * is already true. Metadata only; never serialised into a run config or
   * share code.
   */
  minDay?: number;
  stats?: (ctx: EventContext) => EventStat[];
  nature?: EventNature;
  repeat?: { cooldownDays: number; max?: number };
  lore?: string;
  topic?: string;
  chapter?: string;
  archiveId?: string;
  related?: string[];
  actions?: DirectiveId[];
  effects?: EventEffects;
  /**
   * Expands one def into one record per instance key (e.g. one per
   * invalidated intervention, keyed by kind and start day). Each instance
   * fires once, tracked by its full id in the event memory.
   */
  instances?: (ctx: EventContext) => string[];
  invalidatesInstance?: boolean;
  /**
   * Cash-pressure regime this def detects: fires only on a transition into
   * it (previous regime tracked in the event memory), and again if the
   * regime leaves and later re-enters. Repeat/cooldown do not apply.
   */
  cashTransition?: CashPressure;
  /** Pacing act of the event programme (Emergence 0 ... Endgame 5); metadata only. */
  act?: ActId;
  voice?: EventVoice;
  attribution?: string;
}

export const ACT_LABELS: Record<ActId, string> = {
  0: "Emergence",
  1: "Detection",
  2: "First wave",
  3: "Strain",
  4: "Second wave",
  5: "Endgame",
};

export interface EventMemory {
  fired: Set<string>;
  lastDay: Map<string, number>;
  counts: Map<string, number>;
  cashPressure?: CashPressure;
}

const cashRegimeOf = (ctx: EventContext): CashPressure => {
  const kinds = ctx.entries ? ctx.entries.map((entry) => entry.kind) : ctx.interventions;
  return cashPressure({
    usDeaths: ctx.aggregate("US").d,
    trust: ctx.trustGovernment ?? DEFAULT_TRUST,
    strain: ctx.strain ?? 0,
    relieved: cashRelieved(kinds),
  });
};

export function evaluateEvents(
  defs: readonly EventDef[],
  ctx: EventContext,
  memory: EventMemory,
): EventRecord[] {
  const out: EventRecord[] = [];
  const regimeTracked = defs.some((def) => def.cashTransition !== undefined);
  const currentRegime = regimeTracked ? cashRegimeOf(ctx) : undefined;
  const previousRegime = memory.cashPressure ?? "normal";
  for (const def of defs) {
    if (def.minDay !== undefined && ctx.day < def.minDay) continue;
    if (def.cashTransition !== undefined) {
      if (def.requires?.some((id) => !memory.fired.has(id))) continue;
      if (currentRegime !== def.cashTransition || previousRegime === currentRegime) continue;
      memory.fired.add(def.id);
      memory.lastDay.set(def.id, ctx.day);
      const count = (memory.counts.get(def.id) ?? 0) + 1;
      memory.counts.set(def.id, count);
      out.push({
        id: def.id,
        day: ctx.day,
        level: def.level,
        patch: def.patch,
        poi: def.poi,
        title: def.title,
        body: def.body,
        severity: def.severity,
        stats: def.stats?.(ctx),
        nature: def.nature,
        repeatKey: def.id + ":" + count,
        lore: def.lore,
        topic: def.topic,
        chapter: def.chapter,
        archiveId: def.archiveId,
        related: def.related,
        actions: def.actions,
        effects: def.effects,
        act: def.act,
        voice: def.voice,
        attribution: def.attribution,
      });
      continue;
    }
    if (def.repeat) {
      const count = memory.counts.get(def.id) ?? 0;
      if (def.repeat.max !== undefined && count >= def.repeat.max) continue;
      const last = memory.lastDay.get(def.id);
      if (last !== undefined && ctx.day - last < def.repeat.cooldownDays) continue;
    } else if (memory.fired.has(def.id)) {
      continue;
    }
    if (def.requires?.some((id) => !memory.fired.has(id))) continue;
    if (def.instances) {
      const keys = def.instances(ctx);
      const instanceMet = def.when?.(ctx) ?? keys.length > 0;
      const instanceDue = def.atDay !== undefined && ctx.day >= def.atDay;
      if ((instanceMet || instanceDue) && keys.length > 0) {
        for (const key of keys) {
          const fullId = def.id + ":" + key;
          if (memory.fired.has(fullId)) continue;
          memory.fired.add(fullId);
          memory.lastDay.set(fullId, ctx.day);
          memory.counts.set(fullId, 1);
          out.push({
            id: def.id,
            day: ctx.day,
            level: def.level,
            patch: def.patch,
            poi: def.poi,
            title: def.title,
            body: def.body,
            severity: def.severity,
            stats: def.stats?.(ctx),
            nature: def.nature,
            repeatKey: fullId,
            lore: def.lore,
            topic: def.topic,
            chapter: def.chapter,
            archiveId: def.archiveId,
            related: def.related,
            actions: def.actions,
            effects: def.effects,
            act: def.act,
            voice: def.voice,
            attribution: def.attribution,
            instanceKey: key,
            invalidatesInstance: def.invalidatesInstance,
          });
        }
      }
      continue;
    }
    const conditionMet = def.when?.(ctx) ?? false;
    const due = def.atDay !== undefined && ctx.day >= def.atDay;
    if (!conditionMet && !due) continue;
    memory.fired.add(def.id);
    memory.lastDay.set(def.id, ctx.day);
    const count = (memory.counts.get(def.id) ?? 0) + 1;
    memory.counts.set(def.id, count);
    out.push({
      id: def.id,
      day: ctx.day,
      level: def.level,
      patch: def.patch,
      poi: def.poi,
      title: def.title,
      body: def.body,
      severity: def.severity,
      stats: def.stats?.(ctx),
      nature: def.nature,
      repeatKey: def.repeat ? `${def.id}:${count}` : undefined,
      lore: def.lore,
      topic: def.topic,
      chapter: def.chapter,
      archiveId: def.archiveId,
      related: def.related,
      actions: def.actions,
      effects: def.effects,
      act: def.act,
      voice: def.voice,
      attribution: def.attribution,
    });
  }
  if (currentRegime !== undefined) memory.cashPressure = currentRegime;
  return out;
}

const compact = (n: number): string => {
  if (n >= 1e9) return `${Math.floor((n / 1e9) * 10) / 10}B`;
  if (n >= 1e6) return `${Math.floor((n / 1e6) * 10) / 10}M`;
  if (n >= 1e3) return `${Math.floor((n / 1e3) * 10) / 10}K`;
  return `${Math.round(n)}`;
};

const activeOf = (state: PatchEpi): number =>
  state.e.reduce((acc, value) => acc + value, 0) +
  state.i.reduce((acc, value) => acc + value, 0) +
  state.h;

const populationOf = (ctx: EventContext, id: PatchId): number =>
  ctx.tree.nodes.get(id)?.population ?? 0;

const prevalence = (ctx: EventContext, id: PatchId): number =>
  activeOf(ctx.aggregate(id)) / Math.max(1, populationOf(ctx, id));

const countPatches = (ctx: EventContext, prefix: string): number =>
  ctx.tree.leaves.filter((leaf) => leaf.startsWith(prefix) && activeOf(ctx.aggregate(leaf)) > 0)
    .length;

const governmentTrustOf = (ctx: EventContext): number => ctx.trustGovernment ?? DEFAULT_TRUST;

const publicHealthTrustOf = (ctx: EventContext): number => ctx.trustPublicHealth ?? DEFAULT_TRUST;

const isActiveEntry = (ctx: EventContext, entry: Intervention): boolean =>
  entry.startDay <= ctx.day && (entry.endDay === undefined || ctx.day < entry.endDay);

/**
 * Measure presence. When entries are supplied they are authoritative: only
 * entries active on ctx.day count, so an expired campaign is not present
 * just because its entry is still listed. Without entries, fall back to
 * the interventions set (and, for massVax, the vaccineReleased flag).
 */
const measurePresent = (ctx: EventContext, kind: InterventionKind): boolean => {
  if (ctx.entries !== undefined) {
    return ctx.entries.some((entry) => entry.kind === kind && isActiveEntry(ctx, entry));
  }
  return ctx.interventions.has(kind) || (kind === "massVax" && ctx.vaccineReleased === true);
};

const massVaxPresent = (ctx: EventContext): boolean => measurePresent(ctx, "massVax");

const worldCasesFalling = (ctx: EventContext): boolean =>
  ctx.worldActiveCasesFalling ??
  (ctx.worldActiveDelta !== undefined ? ctx.worldActiveDelta < 0 : false);

const TRAVEL_KINDS: ReadonlySet<InterventionKind> = new Set([
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
]);

const endedTravelRecently = (ctx: EventContext): boolean => {
  const candidates = [...(ctx.recentlyEndedEntries ?? []), ...(ctx.entries ?? [])];
  return candidates.some(
    (entry) =>
      TRAVEL_KINDS.has(entry.kind) &&
      entry.endDay !== undefined &&
      ctx.day - entry.endDay >= 0 &&
      ctx.day - entry.endDay <= 7,
  );
};

const outsideUsInfected = (ctx: EventContext): boolean => {
  for (const leaf of ctx.tree.leaves) {
    if (leaf.startsWith("US")) continue;
    if (activeOf(ctx.aggregate(leaf)) > 0) return true;
  }
  return false;
};

const civilOrderOf = (ctx: EventContext, patch: PatchId) =>
  unrestOf({
    strain: ctx.strain ?? 0,
    trustGovernment: governmentTrustOf(ctx),
    activeShare: prevalence(ctx, patch),
    militarized: measurePresent(ctx, "guardDeployment"),
  });

/**
 * The ambient event programme. `act` places each beat in the run's six-act
 * pacing (Emergence 0, Detection 1, First wave 2, Strain 3, Second wave 4,
 * Endgame 5); `voice` names the register of the body, and `attribution` the
 * in-world source whenever the copy runs longer than an ISAC broadcast (two
 * sentences, twenty words). ISAC bodies stay clipped; long copy belongs to a
 * handler, an analyst or a document.
 */
export const DEFAULT_EVENTS: EventDef[] = [
  {
    id: "intro-briefing",
    minDay: 0,
    act: 0,
    voice: "isac",
    attribution: "SHD operations briefing",
    archiveId: "GP-03-05",
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "Welcome to the SHD",
    body: "SHD network online. Analyst assigned: outbreak watch.",
    severity: "info",
    when: (ctx) => ctx.day === 0,
    lore: "Watch desk active. Hospitals, trust, strain and cash are tracked; the clock moves on your mark.",
  },
  {
    id: "index-cluster",
    minDay: 1,
    act: 0,
    voice: "human",
    attribution: "Mount Sinai emergency intake, quoted by the SHD desk",
    archiveId: "GP-01-01",
    related: ["GP-01-02"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "Mount Sinai ER",
    title: "Unexplained febrile cluster",
    body: "Three severe fever-and-rash cases arrive at Manhattan emergency rooms within 48 hours. No common contact is found.",
    severity: "warning",
    when: (ctx) => ctx.day >= 1,
    stats: () => [
      { label: "Cases", value: "3" },
      { label: "Hospitals", value: "2" },
    ],
    lore: "ISAC has the cluster before the hospitals do: three severe hemorrhagic presentations in forty-eight hours, no shared address, no shared flight. That is not how a known pathogen moves. Manhattan is the index until the data says otherwise, and the data is already late.",
    actions: ["isolate-cases"],
  },
  {
    id: "cash-traceback",
    minDay: 2,
    act: 0,
    voice: "analyst",
    archiveId: "GP-01-02",
    related: ["GP-01-01"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "Cash Processing Facility",
    title: "Traceback points at contaminated currency",
    body: "The traceback links the first cluster to a cash-processing facility in Manhattan. Banknotes are being tested.",
    severity: "warning",
    requires: ["index-cluster"],
    when: (ctx) => ctx.day >= 2,
  },
  {
    id: "er-surge",
    minDay: 3,
    act: 1,
    voice: "human",
    attribution: "Elmhurst Hospital ward log",
    archiveId: "GP-02-02",
    related: ["GP-02-01"],
    level: 2,
    patch: "US-NY-NYC-QN",
    title: "Emergency rooms overwhelmed",
    body: "Hospitals across the boroughs report a surge of hemorrhagic fevers with no confirmed diagnosis.",
    severity: "warning",
    requires: ["index-cluster"],
    when: (ctx) => activeOf(ctx.aggregate("US-NY-NYC")) > 300,
    stats: (ctx) => [
      { label: "Active NYC", value: compact(activeOf(ctx.aggregate("US-NY-NYC"))) },
      { label: "Beds", value: compact(ctx.capacity("US-NY-NYC")) },
    ],
    lore: "Every emergency department in the boroughs is reporting the same picture: fever, rash, hemorrhage, no confirmed diagnosis. Beds are being counted faster than they are being freed. If this is a droplet pathogen, the waiting rooms are the amplifier.",
    actions: ["surge-beds"],
  },
  {
    id: "orthopox-id",
    minDay: 10,
    act: 1,
    voice: "isac",
    archiveId: "GP-01-03",
    related: ["GP-02-01"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "CDC Lab",
    title: "Orthopoxvirus identified",
    body: "Orthopoxvirus identified. Isolation begun.",
    severity: "danger",
    requires: ["er-surge"],
    when: (ctx) => ctx.day >= 10,
  },
  {
    id: "nyc-emergency",
    minDay: 12,
    act: 1,
    voice: "human",
    attribution: "City Hall press briefing, WNBC-4",
    archiveId: "GP-02-03",
    related: ["GP-03-01"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "City Hall",
    title: "New York City declares an emergency",
    body: "The city declares a public health emergency and announces quarantine zones across the five boroughs.",
    severity: "danger",
    requires: ["orthopox-id"],
    when: () => true,
    lore: "City Hall has moved: quarantine zones across the five boroughs, schools next, then the subways. The legal authority is theirs; the operational picture is ours. What we recommend in the next twenty-four hours decides how the city remembers this.",
    actions: ["close-schools", "ground-domestic-travel"],
  },
  {
    id: "schools-closed",
    minDay: 13,
    act: 1,
    voice: "human",
    attribution: "NYC Department of Education notice",
    archiveId: "GP-02-02",
    level: 2,
    patch: "US-NY-NYC-BK",
    title: "Schools closed citywide",
    body: "NYC schools are closed as a distancing measure; the subway continues to run at reduced service.",
    severity: "info",
    requires: ["nyc-emergency"],
    when: (ctx) => ctx.interventions.has("schoolClosure"),
  },
  {
    id: "nyc-hospitals-full",
    minDay: 5,
    act: 2,
    voice: "human",
    attribution: "Bellevue Hospital bed report",
    archiveId: "GP-02-02",
    related: ["GP-04-01"],
    level: 2,
    patch: "US-NY-NYC-BX",
    poi: "Bellevue Hospital",
    title: "NYC hospitals at capacity",
    body: "Beds and ventilators are exhausted. Triage tents are being set up outside the hospitals.",
    severity: "danger",
    requires: ["er-surge"],
    when: (ctx) => ctx.aggregate("US-NY-NYC").h > ctx.capacity("US-NY-NYC"),
    stats: (ctx) => [
      { label: "Hospitalized", value: compact(ctx.aggregate("US-NY-NYC").h) },
      { label: "Beds", value: compact(ctx.capacity("US-NY-NYC")) },
    ],
  },
  {
    id: "airports-closed",
    minDay: 12,
    act: 1,
    voice: "isac",
    archiveId: "GP-02-03",
    level: 2,
    patch: "US-NY-NYC-QN",
    poi: "JFK",
    title: "Air traffic restricted",
    body: "Air traffic restricted. JFK and LaGuardia operating at reduced capacity.",
    severity: "info",
    requires: ["nyc-emergency"],
    when: (ctx) => ctx.interventions.has("travelIntl") || ctx.interventions.has("travelDomestic"),
  },

  {
    id: "us-first-cases",
    minDay: 11,
    act: 1,
    voice: "human",
    attribution: "CDC laboratory network bulletin",
    archiveId: "GP-02-01",
    related: ["GP-02-03"],
    level: 1,
    patch: "US-CA",
    title: "Cases confirmed outside New York",
    body: "Laboratories in California and Illinois confirm cases. Contact tracing is underway nationwide.",
    severity: "warning",
    when: (ctx) => ctx.day > 10 && activeOf(ctx.aggregate("US")) > 5_000,
    stats: (ctx) => [
      { label: "Active US", value: compact(activeOf(ctx.aggregate("US"))) },
      { label: "States hit", value: `${countPatches(ctx, "US")}` },
    ],
    lore: "California and Illinois confirm the same orthopox signature. It left New York before we knew what it was, which makes the border a formality now. Trace what moved, where it landed, and who was standing next to it.",
    actions: ["suspend-intl-travel"],
  },
  {
    id: "us-emergency",
    minDay: 12,
    act: 1,
    voice: "human",
    attribution: "White House statement",
    archiveId: "GP-03-01",
    related: ["GP-06-03"],
    level: 1,
    patch: "US-DC",
    title: "Federal emergency declared",
    body: "The President declares a national emergency and activates the Strategic National Stockpile.",
    severity: "danger",
    requires: ["us-first-cases"],
    when: () => true,
  },
  {
    id: "shd-activated",
    minDay: 12,
    act: 1,
    voice: "isac",
    attribution: "Continuity of government order",
    archiveId: "GP-03-01",
    related: ["GP-03-05"],
    level: 1,
    patch: "US-DC",
    title: "Directive 51 invoked",
    body: "Continuity conditions confirmed. Strategic Homeland Division activated.",
    severity: "danger",
    requires: ["us-emergency"],
    when: () => true,
    lore: "Continuity order in effect. Authority unchanged; operational weight increased.",
  },
  {
    id: "vaccine-release",
    minDay: 20,
    act: 2,
    voice: "isac",
    archiveId: "GP-05-02",
    related: ["GP-05-01"],
    level: 1,
    patch: "US-MD",
    title: "Smallpox vaccine released",
    body: "Smallpox vaccine released from the stockpile. Distribution begun.",
    severity: "info",
    requires: ["us-emergency"],
    when: (ctx) => ctx.day >= 20,
  },
  {
    id: "ring-vax",
    minDay: 22,
    act: 2,
    voice: "human",
    attribution: "CERA vaccination bulletin",
    archiveId: "GP-05-02",
    related: ["GP-05-01"],
    level: 1,
    patch: "US-NY",
    title: "Ring vaccination begins",
    body: "Contact rings around confirmed cases are being vaccinated to interrupt chains of transmission.",
    severity: "info",
    requires: ["vaccine-release"],
    when: (ctx) => ctx.interventions.has("ringVax"),
  },
  {
    id: "mass-vax",
    minDay: 25,
    act: 3,
    voice: "human",
    attribution: "CERA campaign bulletin",
    archiveId: "GP-05-01",
    related: ["GP-05-02"],
    level: 1,
    patch: "US-MD",
    title: "Mass vaccination campaign",
    body: "Mass vaccination sites open nationwide; doses are being administered faster than the outbreak can be traced.",
    severity: "success",
    requires: ["vaccine-release"],
    when: (ctx) => ctx.interventions.has("massVax"),
  },
  {
    id: "inoculation-mandate",
    minDay: 40,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, medical-legal review",
    archiveId: "GP-05-01",
    related: ["GP-05-08", "GP-06-03"],
    level: 1,
    title: "The mandate question",
    body: "Doses are available and uptake is not keeping pace with the curve. The desk can make inoculation compulsory: a single order, effective at once, and one the agency cannot recall once it is signed. Counsel reads the order as legally exposed, and the street will read it as consent withdrawn. The alternative is the slower work of persuasion, and the time it costs.",
    severity: "warning",
    requires: ["vaccine-release"],
    repeat: { cooldownDays: 90, max: 1 },
    when: (ctx) => (ctx.vaccineEfficacy ?? 1) > 0.1 && ctx.aggregate("US").d >= 20_000,
    lore: "A mandate converts a medical question into a question about the state's right to your body. The record will show which way this desk answered.",
    actions: ["order-mandatory-vax", "public-address"],
  },
  {
    id: "us-hospitals-full",
    minDay: 10,
    act: 2,
    voice: "isac",
    archiveId: "GP-04-01",
    level: 1,
    patch: "US-TX",
    title: "US hospitals overwhelmed",
    body: "National hospital capacity exhausted. Fatality rate rising.",
    severity: "danger",
    when: (ctx) => ctx.aggregate("US").h > ctx.capacity("US"),
  },
  {
    id: "us-100k-deaths",
    minDay: 14,
    act: 2,
    voice: "analyst",
    archiveId: "GP-04-01",
    level: 1,
    title: "100,000 dead in the United States",
    body: "Reported deaths cross one hundred thousand. Morgues and funeral homes are overwhelmed.",
    severity: "danger",
    when: (ctx) => ctx.aggregate("US").d > 100_000,
    stats: (ctx) => [
      { label: "Deaths", value: compact(ctx.aggregate("US").d) },
      { label: "Day", value: `${ctx.day}` },
    ],
  },
  {
    id: "us-1m-deaths",
    minDay: 30,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, mortality ledger",
    archiveId: "GP-04-01",
    related: ["GP-04-02"],
    level: 1,
    title: "One million dead in the United States",
    body: "The death toll passes a million, larger than the American Civil War and the 1918 flu combined in absolute terms.",
    severity: "danger",
    when: (ctx) => ctx.aggregate("US").d > 1_000_000,
  },
  {
    id: "second-wave",
    minDay: 151,
    act: 4,
    voice: "analyst",
    archiveId: "GP-06-02",
    level: 1,
    title: "A second wave builds",
    body: "After a brief lull, cases are rising again outside the vaccinated cohorts.",
    severity: "warning",
    requires: ["us-emergency"],
    when: (ctx) => ctx.day > 150 && activeOf(ctx.aggregate("US")) > 1_000_000,
  },

  {
    id: "pandemic-first-export",
    minDay: 14,
    act: 1,
    voice: "isac",
    archiveId: "GP-02-01",
    level: 0,
    patch: "GB",
    title: "First case outside the United States",
    body: "First case confirmed outside the United States. Location: London.",
    severity: "warning",
    requires: ["nyc-emergency"],
    when: outsideUsInfected,
  },
  {
    id: "pandemic-pheic",
    minDay: 30,
    act: 2,
    voice: "human",
    attribution: "WHO emergency committee statement",
    archiveId: "GP-04-03",
    related: ["GP-04-02"],
    level: 0,
    title: "WHO declares a public health emergency",
    body: "The WHO declares a Public Health Emergency of International Concern, or PHEIC.",
    severity: "danger",
    requires: ["pandemic-first-export"],
    when: (ctx) => activeOf(ctx.aggregate("WORLD")) > 1_000,
    lore: "The emergency committee has declared a PHEIC. That is a legal instrument, not a solution. It unlocks reporting, funding and the right to be ignored. Our job is to make sure the next declaration arrives with better numbers attached.",
    actions: ["suspend-intl-travel"],
  },
  {
    id: "pandemic-declared",
    minDay: 45,
    act: 2,
    voice: "analyst",
    archiveId: "GP-04-02",
    related: ["GP-04-03"],
    level: 0,
    title: "WHO declares a pandemic",
    body: "Sustained global transmission is confirmed; the WHO declares a pandemic.",
    severity: "danger",
    requires: ["pandemic-pheic"],
    when: (ctx) => activeOf(ctx.aggregate("WORLD")) > 10_000,
    lore: "Sustained transmission on four continents. The pandemic is declared. The window where this was a New York problem is closed. From here every decision is an allocation decision: beds, doses, cash, attention.",
    actions: ["close-workplaces"],
  },
  {
    id: "pandemic-global-vaccine",
    minDay: 90,
    act: 3,
    voice: "analyst",
    archiveId: "GP-05-01",
    related: ["GP-05-03"],
    level: 0,
    title: "Vaccine distributed internationally",
    body: "COVAX-style distribution starts, but doses are scarce and the queue is long.",
    severity: "info",
    requires: ["us-emergency"],
    when: (ctx) => ctx.day >= 90,
  },
  {
    id: "pandemic-1m-deaths",
    minDay: 21,
    act: 3,
    voice: "isac",
    archiveId: "GP-04-01",
    level: 0,
    title: "One million dead worldwide",
    body: "Update. Global reported deaths exceed one million.",
    severity: "danger",
    when: (ctx) => ctx.aggregate("WORLD").d > 1_000_000,
    stats: (ctx) => [
      { label: "Deaths", value: compact(ctx.aggregate("WORLD").d) },
      { label: "Day", value: `${ctx.day}` },
    ],
  },
  {
    id: "pandemic-10m-deaths",
    minDay: 40,
    act: 4,
    voice: "analyst",
    archiveId: "GP-04-01",
    level: 0,
    title: "Ten million dead worldwide",
    body: "Global reported deaths pass ten million, beyond any pandemic in recorded history.",
    severity: "danger",
    when: (ctx) => ctx.aggregate("WORLD").d > 10_000_000,
  },
  {
    id: "bank-run",
    minDay: 10,
    act: 2,
    voice: "human",
    attribution: "Tribune banking desk",
    archiveId: "GP-01-02",
    related: ["GP-04-02"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "Cash Processing Facility",
    title: "Bank run",
    body: "Withdrawals spike as rumours about the money spread. Banks ration cash and digital payments surge.",
    severity: "danger",
    requires: ["cash-traceback"],
    when: (ctx) => ctx.day >= 10 && prevalence(ctx, "US-NY-NYC") >= 0.0025,
    stats: (ctx) => [
      { label: "Active NYC", value: compact(activeOf(ctx.aggregate("US-NY-NYC"))) },
      { label: "Prevalence", value: `${(prevalence(ctx, "US-NY-NYC") * 100).toFixed(2)}%` },
      { label: "ATM limit", value: "$1,000/day" },
    ],
    lore: "Withdrawals are spiking, banks are rationing, and card networks are buckling under the load. Depositors are losing confidence in the banks, and confidence is the only thing keeping them open. Stabilize the banks or watch the quarantine collapse into a cash panic.",
    actions: ["guarantee-deposits", "bank-holiday"],
  },
  {
    id: "cash-hoarding",
    minDay: 14,
    act: 2,
    voice: "analyst",
    archiveId: "GP-01-02",
    level: 1,
    title: "Cash hoarding",
    body: "Currency demand jumps as households withdraw cash. $100 notes lead the increase while cash payments fall.",
    severity: "info",
    requires: ["us-first-cases"],
    when: (ctx) =>
      ctx.day >= 14 &&
      prevalence(ctx, "US") >= 0.0005 &&
      !ctx.interventions.has("depositGuarantee"),
    stats: (ctx) => [
      { label: "Active US", value: compact(activeOf(ctx.aggregate("US"))) },
      { label: "Cash outstanding", value: "$2.4T" },
      { label: "$100 share of value", value: "83%" },
    ],
  },
  {
    id: "cash-pressure-hoarding",
    minDay: 1,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, cash-pressure model",
    archiveId: "GP-01-02",
    level: 1,
    title: "Cash hoarding takes hold",
    body: "Households strip cash from branches and ATMs as confidence in deposits thins. Currency in circulation spikes while card payments fall away.",
    severity: "warning",
    nature: "emergent",
    cashTransition: "hoarding",
    stats: (ctx) => [
      { label: "US deaths", value: compact(ctx.aggregate("US").d) },
      { label: "Trust", value: Math.round((ctx.trustGovernment ?? DEFAULT_TRUST) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "The withdrawal queues follow the outbreak: fear converting deposits into paper. Every note pulled out of circulation is a note that changed hands twice today. A guarantee restores confidence; a bank holiday gives the banks time to reopen. Either costs less than a collapsed banking system.",
    actions: ["guarantee-deposits", "bank-holiday"],
  },
  {
    id: "cash-pressure-run",
    minDay: 2,
    act: 4,
    voice: "human",
    attribution: "Treasury markets call, transcript",
    archiveId: "GP-01-02",
    related: ["GP-05-02"],
    level: 1,
    patch: "US-DC",
    poi: "Treasury",
    title: "Bank run",
    body: "Queues form outside branches nationwide as depositors demand cash in full. Banks ration withdrawals and armoured carriers cannot keep pace.",
    severity: "danger",
    nature: "emergent",
    cashTransition: "run",
    stats: (ctx) => [
      { label: "US deaths", value: compact(ctx.aggregate("US").d) },
      { label: "Trust", value: Math.round((ctx.trustGovernment ?? DEFAULT_TRUST) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "This is no longer a liquidity problem; it is a belief problem with a queue attached. The run feeds the very crowding that spreads the virus, and the virus feeds the run. Treasury has two levers left: close the banks or guarantee the deposits. Both have to be pulled before the ATMs decide for us.",
    actions: ["guarantee-deposits", "bank-holiday"],
  },
  {
    id: "cash-pressure-eased",
    minDay: 2,
    act: 4,
    voice: "analyst",
    archiveId: "GP-01-02",
    level: 1,
    patch: "US-DC",
    title: "Cash pressure eases",
    body: "With deposits guaranteed or banks closed, withdrawals slow and hoarded currency begins to drift back into circulation.",
    severity: "success",
    nature: "emergent",
    cashTransition: "normal",
    stats: (ctx) => [
      { label: "US deaths", value: compact(ctx.aggregate("US").d) },
      { label: "Trust", value: Math.round((ctx.trustGovernment ?? DEFAULT_TRUST) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "The queues are thinning. Confidence, once guaranteed, does the work that armoured cars could not: notes come back, branches reopen, and the money is just money again. Pressure this high does not stay eased on its own. The deaths that caused it are still arriving.",
  },
  {
    id: "atm-shortage",
    minDay: 13,
    act: 2,
    voice: "human",
    attribution: "Bank branch manager, Bronx",
    archiveId: "GP-01-02",
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ATMs run dry",
    body: "Cash machines empty faster than armoured carriers can refill them. Card payments surge and queues form outside open branches.",
    severity: "warning",
    requires: ["bank-run"],
    when: (ctx) => ctx.day >= 13,
    stats: () => [
      { label: "ATM limit", value: "$1,000/day" },
      { label: "Machines", value: "451,500" },
      { label: "Cash share", value: "14%" },
    ],
  },
  {
    id: "bank-failure",
    minDay: 12,
    act: 2,
    voice: "analyst",
    attribution: "SHD analyst desk, banking supervision note",
    archiveId: "GP-01-02",
    related: ["GP-04-01"],
    level: 1,
    patch: "US-DC",
    title: "A major bank fails",
    body: "Deposits flee an under-insured regional bank. The FDIC is appointed receiver; only insured balances are protected unless Treasury invokes the systemic risk exception.",
    severity: "danger",
    requires: ["bank-run"],
    when: (ctx) => ctx.aggregate("US").d >= 5_000 && !ctx.interventions.has("depositGuarantee"),
    stats: (ctx) => [
      { label: "Deaths", value: compact(ctx.aggregate("US").d) },
      { label: "Insured share", value: "57%" },
      { label: "DIF", value: "$164B" },
    ],
    lore: "A regional bank is gone: deposits fled, the FDIC is receiver, and only insured balances are protected unless Treasury invokes the systemic risk exception. Every uninsured depositor in the country is watching this one. The next forty-eight hours are a confidence question, not a solvency one.",
    actions: ["guarantee-deposits"],
  },
  {
    id: "deposit-guarantee",
    minDay: 11,
    act: 2,
    voice: "human",
    attribution: "Treasury statement",
    archiveId: "GP-01-02",
    related: ["GP-05-01"],
    level: 1,
    patch: "US-DC",
    title: "Deposits guaranteed",
    body: "Treasury and the Fed backstop the banks. With a credible guarantee, withdrawals stop and hoarded cash begins to return.",
    severity: "success",
    requires: ["bank-run"],
    when: (ctx) => ctx.interventions.has("depositGuarantee"),
    stats: () => [
      { label: "Statutory limit", value: "$250K" },
      { label: "Uninsured deposits", value: "$8.1T" },
      { label: "DIF", value: "$164B" },
    ],
  },
  {
    id: "subway-cut",
    minDay: 8,
    act: 1,
    voice: "human",
    attribution: "MTA service notice",
    archiveId: "GP-02-03",
    level: 2,
    patch: "US-NY-NYC-QN",
    poi: "Penn",
    title: "Subway service cut",
    body: "The MTA cuts service to reduce crowding; essential workers lose their main way around the city.",
    severity: "info",
    requires: ["nyc-emergency"],
    when: (ctx) => ctx.day >= 8,
  },
  {
    id: "unrest",
    minDay: 14,
    act: 2,
    voice: "human",
    attribution: "Borough stringer report",
    archiveId: "GP-03-02",
    related: ["GP-03-03"],
    level: 2,
    patch: "US-NY-NYC-BX",
    title: "Unrest in the outer boroughs",
    body: "Quarantine friction boils over: shortages, rumours and confrontations at checkpoints.",
    severity: "warning",
    requires: ["nyc-emergency"],
    when: (ctx) => activeOf(ctx.aggregate("US-NY-NYC")) > 50_000,
    stats: (ctx) => [{ label: "Active NYC", value: compact(activeOf(ctx.aggregate("US-NY-NYC"))) }],
  },
  {
    id: "guard-deployed",
    minDay: 30,
    act: 2,
    voice: "isac",
    archiveId: "GP-03-03",
    related: ["GP-03-01"],
    level: 1,
    patch: "US-NY",
    title: "National Guard deployed",
    body: "National Guard deployed. Quarantine checkpoints established in the Bronx and Queens.",
    severity: "info",
    requires: ["us-emergency"],
    when: (ctx) => ctx.day >= 30,
  },
  {
    id: "vaccine-sites",
    minDay: 26,
    act: 2,
    voice: "human",
    attribution: "KNBC-4 television report",
    archiveId: "GP-05-03",
    related: ["GP-05-02"],
    level: 1,
    patch: "US-CA",
    title: "Vaccination sites open",
    body: "Stadiums and schools become vaccination sites; queues stretch for blocks.",
    severity: "success",
    requires: ["vaccine-release"],
    when: (ctx) => ctx.interventions.has("massVax"),
  },
  {
    id: "global-vaccine-race",
    minDay: 120,
    act: 3,
    voice: "analyst",
    archiveId: "GP-05-03",
    related: ["GP-05-01"],
    level: 0,
    title: "Global vaccine race",
    body: "Every manufacturer with an orthopox platform is being pressed into production. Doses decide outcomes now.",
    severity: "info",
    requires: ["pandemic-declared"],
    when: (ctx) => ctx.day >= 120,
  },
  {
    id: "vaccine-production-ramp",
    minDay: 121,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, production note",
    archiveId: "GP-05-03",
    related: ["GP-05-01", "GP-05-02"],
    level: 0,
    title: "First distribution wave",
    body: "The first production wave reaches distribution: a fraction of the doses the modelling asks for, released against a priority list that changes weekly. Doses, not intent, are the constraint. Every site that opens is limited by what arrives in cold chain, and a directed mass campaign remains the stronger instrument while supply lasts.",
    severity: "info",
    requires: ["global-vaccine-race"],
    when: (ctx) =>
      !(ctx.entries ?? []).some(
        (entry) => entry.kind === "massVax" && isActiveEntry(ctx, entry) && entry.strength >= 0.2,
      ),
    effects: { measure: { kind: "massVax", strength: 0.2, days: 90 } },
  },
  {
    id: "pandemic-burnout",
    minDay: 60,
    act: 5,
    voice: "analyst",
    archiveId: "GP-06-01",
    related: ["GP-06-02"],
    level: 0,
    title: "The outbreak burns out",
    body: "Active cases fall to zero. Survivors inherit whatever remains of the world that made the banknotes.",
    severity: "success",
    requires: ["pandemic-pheic"],
    when: (ctx) => activeOf(ctx.aggregate("WORLD")) < 1 && ctx.aggregate("WORLD").d > 0,
  },
  {
    id: "protest",
    minDay: 15,
    act: 2,
    voice: "human",
    attribution: "Street interview, Lower Manhattan",
    archiveId: "GP-06-02",
    related: ["GP-06-03"],
    level: 1,
    title: "Protests against the restrictions",
    body: "Sustained restrictions and sinking confidence spill into the streets. Crowds demand the measures be lifted or softened.",
    severity: "warning",
    repeat: { cooldownDays: 30 },
    when: (ctx) => (ctx.strain ?? 0) > 60 && (ctx.trustGovernment ?? DEFAULT_TRUST) < 0.3,
    effects: { trustGovernment: -0.02 },
    stats: (ctx) => [
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
      {
        label: "Gov trust",
        value: Math.round((ctx.trustGovernment ?? DEFAULT_TRUST) * 100) + "%",
      },
    ],
  },
  {
    id: "confidence-falters",
    minDay: 8,
    act: 2,
    voice: "analyst",
    attribution: "SHD analyst desk, polling summary",
    archiveId: "GP-06-02",
    related: ["GP-06-01", "GP-06-03"],
    level: 1,
    title: "Confidence falters",
    body: "Polling and street reports agree: faith in the response is falling faster than the outbreak is slowing.",
    severity: "warning",
    requires: ["nyc-emergency"],
    repeat: { cooldownDays: 20, max: 4 },
    // Low trust alone is not unrest: it needs strain behind it, or a critical floor.
    when: (ctx) =>
      governmentTrustOf(ctx) < 0.25 || ((ctx.strain ?? 0) >= 40 && governmentTrustOf(ctx) < 0.35),
    stats: (ctx) => [
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "Legitimacy is the one resource with no stockpile. An address buys belief at the price of doing nothing about the outbreak; a concession buys calm by letting the outbreak run; enforcement buys order and spends the rest. The desk cannot have all three, and the street knows it.",
    actions: ["public-address", "impose-curfew", "order-lockdown"],
  },
  {
    id: "civil-order-watch",
    minDay: 10,
    act: 1,
    voice: "analyst",
    attribution: "SHD analyst desk, civil-order index",
    archiveId: "GP-06-08",
    related: ["GP-06-04", "GP-03-02"],
    level: 1,
    title: "Civil order: watch",
    body: "Analyst assessment: the civil-order index has entered the watch band. Strain and distrust are both climbing, and no single event explains the reading. Watch is not a prediction; it is a request to look.",
    severity: "warning",
    requires: ["nyc-emergency"],
    when: (ctx) => civilOrderOf(ctx, "US-NY-NYC").id === "watch",
  },
  {
    id: "civil-unrest",
    minDay: 10,
    act: 2,
    voice: "human",
    attribution: "Borough stringer report, compiled by the SHD desk",
    archiveId: "GP-06-04",
    related: ["GP-06-02", "GP-03-02"],
    level: 2,
    patch: "US-NY-NYC-BX",
    title: "Civil unrest",
    body: "Crowds confront checkpoints as confidence in the government falls. Stores are shuttered; two precincts report looting.",
    severity: "danger",
    requires: ["nyc-emergency"],
    repeat: { cooldownDays: 25, max: 3 },
    when: (ctx) => governmentTrustOf(ctx) < 0.22,
    effects: { trustGovernment: -0.03 },
    stats: (ctx) => [
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "Order is a resource like any other. A curfew buys the streets back and spends legitimacy; a deposit guarantee or a public concession restores belief and lets the outbreak run. Enforcement and reassurance pull in opposite directions. Decide which you can afford to lose before the crowd does.",
    actions: ["address-city-major", "deploy-guard", "guarantee-deposits", "order-lockdown"],
  },
  {
    id: "occupied-city",
    minDay: 12,
    act: 2,
    voice: "human",
    attribution: "Community radio, Brooklyn, transcribed",
    archiveId: "GP-03-03",
    related: ["GP-06-04", "GP-03-01"],
    level: 2,
    patch: "US-NY-NYC-BK",
    title: "The city under guard",
    body: "Armoured vehicles at intersections, ID checks at subway entrances, and a curfew that does not end. Residents describe the borough as occupied.",
    severity: "danger",
    repeat: { cooldownDays: 30, max: 3 },
    when: (ctx) => measurePresent(ctx, "guardDeployment"),
    effects: { trustGovernment: -0.04 },
    stats: (ctx) => [{ label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" }],
    lore: "This is the part the order did not mention: the guard does not leave when the streets go quiet, because the quiet is the reason it stays. Every checkpoint is a reminder of who ordered it. The trust it spends now is spent for good. There is no ceremony for standing down, and no way to un-occupy a memory.",
    actions: ["address-city-major"],
  },
  {
    id: "unrest-unanswered",
    minDay: 18,
    act: 2,
    voice: "human",
    attribution: "Borough stringer report, compiled by the SHD desk",
    archiveId: "GP-06-07",
    related: ["GP-06-04", "GP-06-02"],
    level: 2,
    patch: "US-NY-NYC-BK",
    title: "The unrest gets no answer",
    body: "The crowds that met the checkpoints are still there, and no order has been issued in reply. Two precincts are dark, a food depot is being emptied by hand, and the desk's three drafted orders sit unsigned.",
    severity: "danger",
    requires: ["civil-unrest"],
    when: (ctx) =>
      civilOrderOf(ctx, "US-NY-NYC-BK").id !== "riot" &&
      governmentTrustOf(ctx) < 0.2 &&
      !measurePresent(ctx, "guardDeployment") &&
      !measurePresent(ctx, "curfew"),
    effects: { trustGovernment: -0.03 },
    stats: (ctx) => [
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    actions: ["address-city-major", "deploy-guard", "impose-curfew"],
  },
  {
    id: "riot-band",
    minDay: 22,
    act: 2,
    voice: "human",
    attribution: "Borough stringer report, compiled by the SHD desk",
    archiveId: "GP-06-08",
    related: ["GP-06-04", "GP-06-02"],
    level: 2,
    patch: "US-NY-NYC-BK",
    title: "The city reaches the riot band",
    body: "A hardware store on Flatbush is open front to back, its shelves handed out through the windows. Two fires run unchecked; the fire companies will not cross the avenue without an escort. On the corner a man with a megaphone reads the emergency orders aloud, and the crowd boos each number as it comes.",
    severity: "danger",
    requires: ["civil-unrest"],
    when: (ctx) => civilOrderOf(ctx, "US-NY-NYC-BK").id === "riot",
    effects: { trustGovernment: -0.04 },
    stats: (ctx) => [
      {
        label: "Civil order",
        value: String(Math.round(civilOrderOf(ctx, "US-NY-NYC-BK").score * 100)) + "/100",
      },
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
    ],
    actions: ["impose-curfew", "deploy-guard", "address-city-major", "order-lockdown"],
  },
  {
    id: "pacification-holds",
    minDay: 34,
    act: 2,
    voice: "analyst",
    attribution: "SHD analyst desk, civil-order note",
    archiveId: "GP-03-06",
    related: ["GP-03-03", "GP-06-04"],
    level: 1,
    patch: "US-NY",
    title: "Pacification holds",
    body: "Analyst assessment: the checkpoints are quiet and the patrols are keeping their posts. Order is up; consent is not measured. The guard is not leaving while the quiet lasts, and the quiet is the only reason it stays.",
    severity: "info",
    requires: ["occupied-city"],
    when: (ctx) => measurePresent(ctx, "guardDeployment") && governmentTrustOf(ctx) >= 0.3,
    stats: (ctx) => [{ label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" }],
    lore: "The checkpoints will outlast the emergency that justified them. That is how occupations are built: one quiet week at a time.",
    actions: ["address-city-major"],
  },
  {
    id: "checkpoint-incident",
    minDay: 36,
    act: 2,
    voice: "human",
    attribution: "Guard company log, Queens checkpoint, quoted by the SHD desk",
    archiveId: "GP-03-06",
    related: ["GP-03-03", "GP-06-04"],
    level: 2,
    patch: "US-NY-NYC-QN",
    title: "Incident at the Queens line",
    body: "A family is turned back at the Queens checkpoint for lacking a work pass. The queue starts shouting, a guard fires a warning volley, and one man goes down with a leg wound. The barrier is down before the ambulance is called.",
    severity: "danger",
    requires: ["occupied-city"],
    when: (ctx) => measurePresent(ctx, "guardDeployment") && governmentTrustOf(ctx) < 0.3,
    effects: { trustGovernment: -0.03 },
    actions: ["address-city-major", "public-address"],
  },
  {
    id: "court-invalidation",
    minDay: 7,
    act: 2,
    voice: "human",
    attribution: "Southern District of New York ruling",
    archiveId: "GP-06-03",
    related: ["GP-03-01"],
    level: 1,
    title: "Court strikes down a measure",
    body: "A court invalidates a restriction on legal-authority grounds. The measure is lifted; the precedent narrows what can be ordered next.",
    severity: "warning",
    instances: (ctx) => [
      ...new Set(
        (ctx.entries ?? [])
          .filter((entry) => entry.severity?.legality === 3 && isActiveEntry(ctx, entry))
          .map((entry) => entry.kind + ":" + entry.startDay),
      ),
    ],
    when: (ctx) =>
      (ctx.entries ?? []).some(
        (entry) => entry.severity?.legality === 3 && isActiveEntry(ctx, entry),
      ),
    effects: { trustGovernment: -0.05 },
    invalidatesInstance: true,
  },
  {
    id: "protest-unrest",
    minDay: 20,
    act: 4,
    voice: "human",
    attribution: "NYPD radio traffic, transcribed",
    archiveId: "GP-06-04",
    related: ["GP-06-02", "GP-06-03"],
    level: 1,
    title: "Protest unrest escalates",
    body: "The demonstrations against the restrictions turn into sustained unrest: roadblocks, station occupations and clashes at checkpoints as strain mounts and confidence in the government stays low.",
    severity: "danger",
    nature: "emergent",
    requires: ["protest"],
    repeat: { cooldownDays: 45 },
    when: (ctx) => {
      const restrictive: InterventionKind[] = [
        "lockdown",
        "workplace",
        "curfew",
        "schoolClosure",
        "gatheringLimit",
      ];
      return (
        (ctx.strain ?? 0) >= 70 &&
        governmentTrustOf(ctx) < 0.3 &&
        restrictive.some((kind) => measurePresent(ctx, kind))
      );
    },
    effects: { trustGovernment: -0.03 },
    stats: (ctx) => [
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "misinformation-wave",
    minDay: 14,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, information environment note",
    archiveId: "GP-05-04",
    related: ["GP-05-02", "GP-05-01"],
    level: 1,
    title: "Misinformation wave",
    body: "A coordinated rumour wave about the vaccine campaign sweeps the networks. Confidence in public-health authorities falls and adherence at vaccination sites drops while the wave runs its course.",
    severity: "warning",
    nature: "emergent",
    repeat: { cooldownDays: 60 },
    when: (ctx) =>
      massVaxPresent(ctx) && (publicHealthTrustOf(ctx) < 0.5 || governmentTrustOf(ctx) < 0.35),
    effects: {
      trustPublicHealth: -0.04,
      measure: { kind: "massVax", strength: 0, days: 21 },
    },
    stats: (ctx) => [
      { label: "PH trust", value: Math.round(publicHealthTrustOf(ctx) * 100) + "%" },
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "vaccine-safety-shock",
    minDay: 7,
    act: 4,
    voice: "analyst",
    attribution: "SHD analyst desk, pharmacovigilance note",
    archiveId: "GP-05-05",
    related: ["GP-05-02", "GP-05-04"],
    level: 1,
    title: "Vaccine safety shock",
    body: "Reports of severe adverse events following vaccination trigger a safety shock. Confidence in public-health authorities falls and the mass vaccination campaign stands paused for 14 days; no site reopens without a new order from the desk.",
    severity: "danger",
    nature: "emergent",
    when: (ctx) => {
      if (publicHealthTrustOf(ctx) >= 0.45) return false;
      // A shock needs an active campaign that has actually been running for
      // at least 7 days. No entry (or an expired one) means no campaign to
      // pause, so the one shot is not spent.
      const entry = (ctx.entries ?? []).find((e) => e.kind === "massVax" && isActiveEntry(ctx, e));
      return entry !== undefined && ctx.day - entry.startDay >= 7;
    },
    effects: {
      trustPublicHealth: -0.05,
      measure: { kind: "massVax", strength: 0, days: 14 },
    },
    stats: (ctx) => [
      { label: "PH trust", value: Math.round(publicHealthTrustOf(ctx) * 100) + "%" },
      { label: "Pause", value: "14 days" },
    ],
  },
  {
    id: "vaccine-trial-failure",
    minDay: 40,
    act: 4,
    voice: "isac",
    archiveId: "GP-05-06",
    related: ["GP-05-02", "GP-05-07"],
    level: 1,
    patch: "US-MD",
    poi: "CERA Trial Board",
    title: "Vaccine trial fails",
    body: "Trial readout: no protection. Stockpile vaccine ineffective against the chimera.",
    severity: "danger",
    nature: "emergent",
    requires: ["vaccine-release"],
    when: (ctx) =>
      (ctx.vaccineEfficacy ?? 1) <= 0.1 &&
      (ctx.entries ?? []).some(
        (entry) =>
          entry.kind === "massVax" &&
          entry.strength > 0 &&
          isActiveEntry(ctx, entry) &&
          ctx.day - entry.startDay >= 30,
      ),
    effects: {
      trustPublicHealth: -0.08,
      measure: { kind: "massVax", strength: 0, days: 21 },
    },
  },
  {
    id: "vaccine-fallout",
    minDay: 40,
    act: 4,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine confidence note",
    archiveId: "GP-06-05",
    related: ["GP-05-06", "GP-05-04"],
    level: 1,
    title: "Vaccine fallout",
    body: "The stockpile campaign is over and the argument about it is not. Doses are recalled from every site, lot numbers are read on the evening bulletins, and the queues outside the vaccination tents turn into crowds with signs. The rumour set is familiar: the vaccine caused the cases, the trial was built to fail, the doses were never vaccine. Each version is more useful to its believers than the null result. Public-health trust is falling across every medical intervention, vaccination included. The protests are small and local for now. The next campaign will be judged before it is read out.",
    severity: "warning",
    nature: "emergent",
    requires: ["vaccine-trial-failure"],
    repeat: { cooldownDays: 30, max: 2 },
    when: () => true,
    effects: { trustPublicHealth: -0.04 },
    stats: (ctx) => [
      { label: "PH trust", value: Math.round(publicHealthTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "vaccine-retrial-offer",
    minDay: 40,
    act: 4,
    voice: "human",
    attribution: "CERA medical wing protocol memorandum",
    archiveId: "GP-05-07",
    related: ["GP-05-06", "GP-05-08"],
    level: 1,
    patch: "US-MD",
    title: "Retrial authorised",
    body: "The board authorises a second campaign on the candidate developed from the New York samples, and the board reads the trial from the campaign's start day. Enrolment is voluntary, the first result is printed on the consent page, and no site opens until its cold chain is certified. Doses are the constraint: the candidate is being produced in converted facilities at a fraction of the demand, and the campaign that follows will be a cohort, not a country. If the candidate protects, the record will show it. If it does not, the board will say so in the same forum it used for the first result.",
    severity: "info",
    requires: ["vaccine-trial-failure"],
    when: () => true,
  },
  {
    id: "retrial-unclaimed",
    minDay: 55,
    act: 4,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine programme note",
    archiveId: "GP-05-10",
    related: ["GP-05-07", "GP-05-08"],
    level: 1,
    title: "The retrial is never claimed",
    body: "Analyst assessment: the board authorised a second campaign and no campaign is running. The enrolment sites are staffed, the cold chain is certified, and the doses are sitting. A held order is still a decision; this one is costing the only cohort that volunteered.",
    severity: "warning",
    requires: ["vaccine-retrial-offer"],
    when: (ctx) => !massVaxPresent(ctx),
    effects: { trustPublicHealth: -0.02 },
  },
  {
    id: "vaccine-retrial-result",
    minDay: 60,
    act: 5,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine efficacy readout",
    archiveId: "GP-05-08",
    related: ["GP-05-07", "GP-05-01"],
    level: 1,
    title: "Retrial readout",
    body: "Sixty days into the second campaign the readout arrives and the confidence is not there to receive it. The admissions curve separates from the comparison group, but the interval is wide and the public has heard a promise before. Attendance at the sites falls; the board suspends the campaign for three weeks pending a messaging review. The trial did not fail. The argument around it did, and the pause is paid for in doses that will not be administered.",
    severity: "warning",
    nature: "emergent",
    requires: ["vaccine-retrial-offer"],
    repeat: { cooldownDays: 60, max: 1 },
    when: (ctx) =>
      publicHealthTrustOf(ctx) < 0.4 &&
      (ctx.entries ?? []).some(
        (entry) =>
          entry.kind === "massVax" &&
          entry.strength > 0 &&
          isActiveEntry(ctx, entry) &&
          ctx.day - entry.startDay >= 60,
      ),
    effects: {
      trustPublicHealth: -0.05,
      measure: { kind: "massVax", strength: 0, days: 21 },
    },
  },
  {
    id: "vaccine-retrial-success",
    minDay: 60,
    act: 5,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine efficacy readout",
    archiveId: "GP-05-08",
    related: ["GP-05-07", "GP-05-01"],
    level: 1,
    title: "Retrial readout: protection",
    body: "Sixty days into the second campaign the readout arrives. Among recipients the hospital admissions curve separates from the comparison group; the death curve separates later and less cleanly. The effect belongs to a small treated cohort. Doses, not intent, remain the constraint, and the confidence interval is still wide. The campaign continues while supply allows, and the null result stays in the record beside this one. The archive does not get to keep only the flattering page.",
    severity: "success",
    nature: "emergent",
    requires: ["vaccine-retrial-offer"],
    repeat: { cooldownDays: 60, max: 1 },
    when: (ctx) =>
      publicHealthTrustOf(ctx) >= 0.4 &&
      (ctx.entries ?? []).some(
        (entry) =>
          entry.kind === "massVax" &&
          entry.strength > 0 &&
          isActiveEntry(ctx, entry) &&
          ctx.day - entry.startDay >= 60,
      ),
    effects: {
      trustPublicHealth: 0.05,
      measure: { kind: "massVax", strength: 0.45, days: 120 },
    },
  },
  {
    id: "travel-rebound",
    minDay: 7,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, border note",
    archiveId: "GP-02-04",
    related: ["GP-02-03", "GP-02-01"],
    level: 0,
    title: "Travel rebounds",
    body: "With a travel measure recently lifted and active cases falling worldwide, bookings surge and routes reopen faster than surveillance can be rebuilt. Importation risk rises again behind the improving curve.",
    severity: "warning",
    nature: "emergent",
    repeat: { cooldownDays: 30 },
    when: (ctx) => endedTravelRecently(ctx) && worldCasesFalling(ctx),
    stats: (ctx) => [
      { label: "World active", value: compact(activeOf(ctx.aggregate("WORLD"))) },
      {
        label: "Trend",
        value:
          ctx.worldActiveDelta !== undefined
            ? ctx.worldActiveDelta < 0
              ? "falling"
              : "rising"
            : worldCasesFalling(ctx)
              ? "falling"
              : "unknown",
      },
    ],
  },

  {
    id: "tv-segment",
    act: 1,
    voice: "human",
    attribution: "WNBC-4 evening broadcast, transcript",
    archiveId: "GP-02-05",
    related: ["GP-02-02"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "30 Rock",
    minDay: 3,
    title: "Local news opens on the fever ward",
    body: 'A reporter in a paper mask stands outside the emergency room: "They will not say the name of it yet. They will say there is no reason to panic, and then they will say the waiting room is closed."',
    severity: "info",
    requires: ["index-cluster"],
  },
  {
    id: "radio-call-in",
    act: 2,
    voice: "human",
    attribution: "WABC radio, call-in segment",
    archiveId: "GP-04-02",
    related: ["GP-02-03"],
    level: 1,
    minDay: 15,
    title: "Talk radio takes the outbreak",
    body: "Callers trade rumours about the quarantine: a nurse who says the wards are full, a driver who says the checkpoints are not, a man who says the government is lying about the count. The host lets each one run.",
    severity: "info",
    requires: ["us-first-cases"],
    repeat: { cooldownDays: 21, max: 3 },
  },
  {
    id: "hospital-corridor",
    act: 2,
    voice: "human",
    attribution: "Bellevue corridor, nurse's note",
    archiveId: "GP-02-02",
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "Bellevue Hospital",
    minDay: 6,
    title: "A note from the corridor",
    body: 'Gurneys line the hallway three deep. A nurse writes on the back of a glove wrapper: "We are out of gowns, not patients. If you are reading this, take the stairs."',
    severity: "info",
    requires: ["er-surge"],
  },
  {
    id: "banker-memo",
    act: 2,
    voice: "human",
    attribution: "Internal memo, Manhattan clearing bank",
    archiveId: "GP-01-02",
    related: ["GP-01-01"],
    level: 2,
    patch: "US-NY-NYC-MN",
    poi: "Cash Processing Facility",
    minDay: 11,
    title: "A banker's memo on the queues",
    body: 'Branch managers are told to keep the doors open and the teller drawers short. "Do not speculate on the cause of the withdrawals. Do not use the word run. Count the queue and report it hourly."',
    severity: "info",
    requires: ["bank-run"],
  },
  {
    id: "teacher-diary",
    act: 2,
    voice: "human",
    attribution: "Teacher's diary, Brooklyn",
    archiveId: "GP-03-04",
    related: ["GP-02-02", "GP-06-02"],
    level: 2,
    patch: "US-NY-NYC-BK",
    minDay: 16,
    title: "A teacher's diary, week two",
    body: 'The school is closed, so she teaches from a kitchen table and grades what comes back. "Half my class has stopped answering. I keep the register open anyway. Attendance is the only roll call I know how to take."',
    severity: "info",
    requires: ["nyc-emergency"],
  },
  {
    id: "rumour-chain",
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, information environment note",
    archiveId: "GP-05-04",
    related: ["GP-05-02"],
    level: 1,
    minDay: 20,
    title: "The rumour chain",
    body: "Analyst assessment: the same three claims circulate in different order: that the vaccine is the cause, that the count is capped, that the quarantine is a land grab. Evidence for each is low; reach is high. Recommendation: track the chain, not the claim.",
    severity: "info",
    requires: ["us-first-cases"],
    when: (ctx) => publicHealthTrustOf(ctx) < 0.5,
  },
  {
    id: "rumour-correction",
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, information environment note",
    archiveId: "GP-06-06",
    related: ["GP-05-04", "GP-05-02"],
    level: 1,
    minDay: 20,
    title: "The correction outruns the rumour",
    body: "Analyst assessment: site-level numbers are landing ahead of the rumour for once: doses administered, adverse events, deaths by week. Confidence in public health is holding. Do not generalise from one good week; keep publishing the denominator.",
    severity: "info",
    requires: ["us-first-cases"],
    when: (ctx) => publicHealthTrustOf(ctx) >= 0.5,
  },
  {
    id: "court-filing",
    act: 4,
    voice: "human",
    attribution: "Complaint filed, Southern District of New York",
    archiveId: "GP-04-04",
    related: ["GP-06-03", "GP-03-01"],
    level: 1,
    patch: "US-NY-NYC-MN",
    minDay: 35,
    title: "A court filing against the emergency",
    body: "Plaintiffs argue the quarantine orders lack statutory authority and no end date. The filing is thirty pages of citations and one photograph of a checkpoint. The government has fourteen days to respond.",
    severity: "info",
    requires: ["us-emergency"],
  },
  {
    id: "court-ruling",
    act: 4,
    voice: "human",
    attribution: "Southern District of New York, order excerpt",
    archiveId: "GP-06-03",
    related: ["GP-04-04", "GP-03-01"],
    level: 1,
    minDay: 40,
    title: "The court rules against the emergency",
    body: "The order finds that the quarantine exceeds the authority cited and sets a date for compliance. The government asks for a stay. Checkpoints are told to hold pending appeal, which everyone at the barrier understands to mean: keep standing where you are.",
    severity: "info",
    requires: ["court-filing"],
    when: (ctx) => governmentTrustOf(ctx) < 0.35,
  },
  {
    id: "vaccination-queue",
    act: 3,
    voice: "human",
    attribution: "CERA site log, Queens",
    archiveId: "GP-05-09",
    related: ["GP-05-02", "GP-05-03"],
    level: 1,
    patch: "US-NY-NYC-QN",
    minDay: 22,
    title: "The vaccination queue",
    body: 'The queue wraps two blocks and mostly stands in silence. A site worker logs the same question at the front of it: "If this is the one that works, why are there soldiers?"',
    severity: "info",
    requires: ["vaccine-release"],
  },
  {
    id: "shipping-manifest",
    act: 2,
    voice: "human",
    attribution: "Port of Newark, cargo manifest",
    archiveId: "GP-02-06",
    related: ["GP-02-03"],
    level: 1,
    patch: "US-NJ",
    minDay: 13,
    title: "A manifest of what is not arriving",
    body: 'The manifest lists masks, gloves and IV fluid, then lists them again as delayed. A handwritten note in the margin: "Clerk says the ship is anchored. Clerk says the crew is not allowed ashore. Clerk says this is normal now."',
    severity: "info",
    requires: ["us-first-cases"],
  },
  {
    id: "cera-field-memo",
    act: 3,
    voice: "human",
    attribution: "CERA field memo, Farley",
    archiveId: "GP-06-06",
    related: ["GP-03-03", "GP-05-04"],
    level: 1,
    patch: "US-NY-NYC-MN",
    poi: "James Farley Post Office",
    minDay: 25,
    title: "CERA memo: rumour control",
    body: 'Field teams are instructed to answer questions with numbers where numbers exist and with "unknown" where they do not. "Do not repeat a rumour to deny it. Do not promise a date you have not been given. The population is keeping score."',
    severity: "info",
    requires: ["nyc-emergency"],
  },
];
