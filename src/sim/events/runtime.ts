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
  rt?: (id: PatchId) => number;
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
  budget = Number.POSITIVE_INFINITY,
): EventRecord[] {
  const out: EventRecord[] = [];
  const regimeTracked = defs.some((def) => def.cashTransition !== undefined);
  const currentRegime = regimeTracked ? cashRegimeOf(ctx) : undefined;
  const previousRegime = memory.cashPressure ?? "normal";
  let spent = 0;
  let cashSeen = false;
  for (const def of defs) {
    const exempt = def.instances !== undefined || def.effects?.measure !== undefined;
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
    spent += 1;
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
  if (currentRegime !== undefined && (cashSeen || spent < budget))
    memory.cashPressure = currentRegime;
  return out;
}

export const compact = (n: number): string => {
  if (n >= 1e9) return `${Math.floor((n / 1e9) * 10) / 10}B`;
  if (n >= 1e6) return `${Math.floor((n / 1e6) * 10) / 10}M`;
  if (n >= 1e3) return `${Math.floor((n / 1e3) * 10) / 10}K`;
  return `${Math.round(n)}`;
};

export const activeOf = (state: PatchEpi): number =>
  state.e.reduce((acc, value) => acc + value, 0) +
  state.i.reduce((acc, value) => acc + value, 0) +
  state.h;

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

/**
 * Measure presence. When entries are supplied they are authoritative: only
 * entries active on ctx.day count, so an expired campaign is not present
 * just because its entry is still listed. Without entries, fall back to
 * the interventions set (and, for massVax, the vaccineReleased flag).
 */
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

export const civilOrderOf = (ctx: EventContext, patch: PatchId) =>
  unrestOf({
    strain: ctx.strain ?? 0,
    trustGovernment: governmentTrustOf(ctx),
    activeShare: prevalence(ctx, patch),
    militarized: measurePresent(ctx, "guardDeployment"),
  });
