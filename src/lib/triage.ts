import type { ConditionState } from "@/lib/condition";
import type { EventRecord, EventSeverity } from "@/sim/types";

/**
 * How an arrival reaches the player: an interruption that owns the screen, a
 * queued item on the board, or a line in the log. Pure and deterministic.
 */
export type TriageTier = "interrupt" | "queue" | "log";

export type TriageCategory =
  | "decision"
  | "collapse"
  | "capacity"
  | "trust"
  | "money"
  | "travel"
  | "lore";

/** Which categories may interrupt the player. Collapse ignores its flag. */
export type InterruptBudget = Record<TriageCategory, boolean>;

/**
 * Only decisions and collapse interrupt by default; everything else queues
 * until the player opts into more interruption.
 */
export const DEFAULT_INTERRUPT_BUDGET: InterruptBudget = {
  decision: true,
  collapse: true,
  capacity: false,
  trust: false,
  money: false,
  travel: false,
  lore: false,
};

const isUrgent = (severity: EventSeverity): boolean =>
  severity === "warning" || severity === "danger";

const isCollapsing = (condition: ConditionState): boolean =>
  condition.id === "imminent" || condition.id === "collapsed";

/** Topic keywords per category, matched case-insensitively as substrings. */
const TOPIC_KEYWORDS: Partial<Record<TriageCategory, readonly string[]>> = {
  capacity: ["capacity", "hospital"],
  trust: ["trust", "protest", "court"],
  money: ["money", "bank"],
  travel: ["travel", "border"],
};

const topicMatches = (topic: string, category: TriageCategory): boolean =>
  (TOPIC_KEYWORDS[category] ?? []).some((keyword) => topic.includes(keyword));

/**
 * The category an arrival belongs to. Actions make it a decision; a danger
 * event about capacity is a capacity event; topics pick out trust, money and
 * travel; archive-linked or info events are lore; the rest defaults to
 * capacity. Collapse is a condition of the run, never an event category.
 */
export function categoryOf(event: EventRecord): TriageCategory {
  if (event.actions && event.actions.length > 0) return "decision";
  const topic = (event.topic ?? "").toLowerCase();
  if (event.severity === "danger" && topicMatches(topic, "capacity")) return "capacity";
  if (topicMatches(topic, "trust")) return "trust";
  if (topicMatches(topic, "money")) return "money";
  if (topicMatches(topic, "travel")) return "travel";
  if (event.archiveId || event.severity === "info") return "lore";
  return "capacity";
}

/**
 * The tier for one arrival. Info and success only log. While the condition
 * ladder is imminent or collapsed, any warning-or-worse event interrupts
 * regardless of the budget. Otherwise warning/danger events interrupt when
 * their category is enabled and queue when it is not.
 */
export function tierOf(
  event: EventRecord,
  condition: ConditionState,
  budget: InterruptBudget,
): TriageTier {
  if (!isUrgent(event.severity)) return "log";
  if (isCollapsing(condition)) return "interrupt";
  return budget[categoryOf(event)] ? "interrupt" : "queue";
}

/** Autoplay should stop when any arrival would interrupt the player. */
export function shouldAutoPause(
  events: EventRecord[],
  condition: ConditionState,
  budget: InterruptBudget,
): boolean {
  return events.some((event) => tierOf(event, condition, budget) === "interrupt");
}
