import type { DarkZoneReading } from "@/lib/dark-zone";
import { unrestOf } from "@/lib/unrest";
import { activeOf } from "@/sim/aggregate";
import { guardStrengthOfStage } from "@/sim/guard";
import type { CastDeathDecl, CastVoiceId } from "@/sim/model/cast";
import type { EventDocumentKind } from "@/sim/model/documents";
import { type CashPressure, cashPressure, cashRelieved } from "@/sim/money";
import { DEFAULT_TRUST } from "@/sim/resources";
import { hourOf } from "@/sim/time";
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
import type { UtilitiesReading } from "@/sim/utilities";

export interface EventContext {
  day: number;
  tree: PatchTree;
  aggregate: (id: PatchId) => PatchEpi;
  capacity: (id: PatchId) => number;
  rt?: (id: PatchId) => number;
  interventions: ReadonlySet<InterventionKind>;
  strain?: number;
  /** The desk's hold on the Guard, 0-100 (see @/lib/integrity). */
  commandIntegrity?: number;
  utilities?: UtilitiesReading;
  darkZone?: DarkZoneReading;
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
  hour?: number;
  level: Level;
  patch?: PatchId;
  poi?: string;
  title: string;
  body: string;
  severity: EventSeverity;
  requires?: string[];
  when?: (ctx: EventContext) => boolean;
  /** Fires even when the day's cadence budget is spent (state-end beats). */
  priority?: boolean;
  atDay?: number;
  minDay?: number;
  stats?: (ctx: EventContext) => EventStat[];
  nature?: EventNature;
  repeat?: { cooldownDays: number; max?: number };
  lore?: string;
  topic?: string;
  chapter?: string;
  archiveId?: string;
  deadlineDays?: number;
  related?: string[];
  actions?: DirectiveId[];
  effects?: EventEffects;
  instances?: (ctx: EventContext) => string[];
  invalidatesInstance?: boolean;
  cashTransition?: CashPressure;
  act?: ActId;
  voice?: EventVoice;
  attribution?: string;
  document?: EventDocumentKind;
  castVoice?: CastVoiceId;
  castDeath?: CastDeathDecl;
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
  budget = Number.POSITIVE_INFINITY,
): EventRecord[] {
  const out: EventRecord[] = [];
  const regimeTracked = defs.some((def) => def.cashTransition !== undefined);
  const currentRegime = regimeTracked ? cashRegimeOf(ctx) : undefined;
  const previousRegime = memory.cashPressure ?? "normal";
  let spent = 0;
  let cashSeen = false;
  for (const def of defs) {
    const actions = def.level === 0 ? undefined : def.actions;
    const exempt =
      def.priority === true ||
      def.instances !== undefined ||
      def.cashTransition !== undefined ||
      def.effects?.measure !== undefined ||
      def.atDay !== undefined;
    if (!exempt && spent >= budget) continue;
    if (def.minDay !== undefined && ctx.day < def.minDay) continue;
    if (def.cashTransition !== undefined) {
      if (def.requires?.some((id) => !memory.fired.has(id))) continue;
      cashSeen = true;
      if (currentRegime !== def.cashTransition || previousRegime === currentRegime) continue;
      memory.fired.add(def.id);
      memory.lastDay.set(def.id, ctx.day);
      const count = (memory.counts.get(def.id) ?? 0) + 1;
      memory.counts.set(def.id, count);
      out.push({
        id: def.id,
        day: ctx.day,
        hour: hourOf(def),
        level: def.level,
        patch: def.patch,
        poi: def.poi,
        title: def.title,
        body: def.body,
        severity: def.severity,
        stats: def.stats?.(ctx),
        nature: def.nature,
        repeatKey: `${def.id}:${count}`,
        lore: def.lore,
        topic: def.topic,
        chapter: def.chapter,
        archiveId: def.archiveId,
        deadlineDays: def.deadlineDays,
        related: def.related,
        actions,
        effects: def.effects,
        act: def.act,
        voice: def.voice,
        attribution: def.attribution,
        document: def.document,
        castVoice: def.castVoice,
        castDeath: def.castDeath,
      });
      spent += 1;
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
            hour: hourOf(def),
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
            deadlineDays: def.deadlineDays,
            related: def.related,
            actions,
            effects: def.effects,
            act: def.act,
            voice: def.voice,
            attribution: def.attribution,
            document: def.document,
            castVoice: def.castVoice,
            castDeath: def.castDeath,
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
    // A one-shot event fired again (its memory was re-opened) needs an id the
    // log can tell apart from the first firing: the inbox, the dossier and the
    // one-decision-per-event rule all key on it. Repeating and instance events
    // already carry a repeatKey for the same purpose.
    const recordId =
      def.repeat === undefined && def.instances === undefined && count > 1
        ? `${def.id}#${count}`
        : def.id;
    // A priority beat is exempt from the budget in both directions: it does
    // not wait for a slot, and it does not take one from a later family.
    if (def.priority !== true) spent += 1;
    out.push({
      id: recordId,
      day: ctx.day,
      hour: hourOf(def),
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
      deadlineDays: def.deadlineDays,
      related: def.related,
      actions,
      effects: def.effects,
      act: def.act,
      voice: def.voice,
      attribution: def.attribution,
      document: def.document,
      castVoice: def.castVoice,
      castDeath: def.castDeath,
    });
  }
  if (currentRegime !== undefined && (cashSeen || spent < budget))
    memory.cashPressure = currentRegime;
  out.sort((a, b) => hourOf(a) - hourOf(b));
  return out;
}

// One implementation, in @/sim/format; re-exported so existing importers of
// the runtime keep working.
export { compact } from "@/sim/format";

const populationOf = (ctx: EventContext, id: PatchId): number =>
  ctx.tree.nodes.get(id)?.population ?? 0;

export const prevalence = (ctx: EventContext, id: PatchId): number =>
  activeOf(ctx.aggregate(id)) / Math.max(1, populationOf(ctx, id));

export const countPatches = (ctx: EventContext, prefix: string): number =>
  ctx.tree.leaves.filter((leaf) => leaf.startsWith(prefix) && activeOf(ctx.aggregate(leaf)) > 0)
    .length;

export const governmentTrustOf = (ctx: EventContext): number =>
  ctx.trustGovernment ?? DEFAULT_TRUST;

export const publicHealthTrustOf = (ctx: EventContext): number =>
  ctx.trustPublicHealth ?? DEFAULT_TRUST;

export const isActiveEntry = (ctx: EventContext, entry: Intervention): boolean =>
  entry.startDay <= ctx.day && (entry.endDay === undefined || ctx.day < entry.endDay);

export const measurePresent = (ctx: EventContext, kind: InterventionKind): boolean => {
  if (ctx.entries !== undefined) {
    return ctx.entries.some((entry) => entry.kind === kind && isActiveEntry(ctx, entry));
  }
  return ctx.interventions.has(kind) || (kind === "massVax" && ctx.vaccineReleased === true);
};

export const massVaxPresent = (ctx: EventContext): boolean => measurePresent(ctx, "massVax");

export const worldCasesFalling = (ctx: EventContext): boolean =>
  ctx.worldActiveCasesFalling ??
  (ctx.worldActiveDelta !== undefined ? ctx.worldActiveDelta < 0 : false);

const TRAVEL_KINDS: ReadonlySet<InterventionKind> = new Set([
  "travelDomestic",
  "travelIntl",
  "travelQuarantine",
]);

export const endedTravelRecently = (ctx: EventContext): boolean => {
  const candidates = [...(ctx.recentlyEndedEntries ?? []), ...(ctx.entries ?? [])];
  return candidates.some(
    (entry) =>
      TRAVEL_KINDS.has(entry.kind) &&
      entry.endDay !== undefined &&
      ctx.day - entry.endDay >= 0 &&
      ctx.day - entry.endDay <= 7,
  );
};

export const outsideUsInfected = (ctx: EventContext): boolean => {
  for (const leaf of ctx.tree.leaves) {
    if (leaf.startsWith("US")) continue;
    if (activeOf(ctx.aggregate(leaf)) > 0) return true;
  }
  return false;
};

export const civilOrderOf = (ctx: EventContext, patch: PatchId) => {
  // The stage is the measure's strength; a context that carries only the kind
  // (no entries) reads as the lowest rung rather than as full suppression.
  const standing = (ctx.entries ?? [])
    .filter((entry) => entry.kind === "guardDeployment" && isActiveEntry(ctx, entry))
    .reduce((highest, entry) => Math.max(highest, entry.strength), 0);
  const guardStrength = measurePresent(ctx, "guardDeployment")
    ? Math.max(standing, guardStrengthOfStage(0))
    : 0;
  return unrestOf({
    strain: ctx.strain ?? 0,
    trustGovernment: governmentTrustOf(ctx),
    activeShare: prevalence(ctx, patch),
    guardStrength,
  });
};
