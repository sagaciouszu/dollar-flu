import { hourOf } from "@/sim/time";
import type { SandboxState } from "@/store/sandbox";

/** What a tally reads: the run fields a day's derivation needs. */
export type TallySource = Pick<
  SandboxState,
  "events" | "resolutions" | "threads" | "lastStep" | "level"
>;

/** What a wire row is: the mark and the word that open its line. */
export type WireKind = "incoming" | "order" | "promise" | "return";

/** One line of the day's wire, stamped for the strip and toned for the text. */
export interface DayTallyRow {
  stamp: string;
  kind: WireKind;
  text: string;
  tone: string;
}

/** The day's counts, its last step and the wire rows, derived once. */
export interface DayTally {
  beats: number;
  orders: number;
  returns: number;
  promises: number;
  open: number;
  lastStep: SandboxState["lastStep"];
  wire: DayTallyRow[];
}

/** A day's tally: the visible beats, what was issued or held, and what is still owed. */
export function dayTally(day: number, source: TallySource): DayTally {
  const dayEvents = source.events.filter(
    (entry) => entry.day === day && entry.level <= source.level,
  );
  const dayOrders = source.resolutions.filter((entry) => entry.day === day);
  const dayReturns = source.threads.returns.filter((entry) => entry.day === day);
  const promises =
    source.threads.promises.length +
    source.threads.scheduled.filter((entry) => entry.dueDay > day).length;
  const open = source.events.filter(
    (entry) =>
      entry.day <= day && !source.resolutions.some((resolution) => resolution.eventId === entry.id),
  ).length;
  // A beat carries its clock time, so the day's beats read in order first.
  // Orders and returns are stamped with the day alone and follow it.
  const wire: DayTallyRow[] = [
    ...dayEvents
      .map((entry) => ({
        stamp: `D${String(entry.day).padStart(3, "0")} · ${String(hourOf(entry)).padStart(2, "0")}:00`,
        kind: "incoming" as const,
        text: `INCOMING · ${entry.title}`,
        tone: "text-foreground",
      }))
      .sort((a, b) => a.stamp.localeCompare(b.stamp)),
    ...dayOrders.map((entry) => ({
      stamp: `D${String(entry.day).padStart(3, "0")}`,
      kind: "order" as const,
      text: `${entry.kind === "hold" ? "ORDER HELD" : "ORDER ISSUED"} · ${entry.label}`,
      tone: "text-primary",
    })),
    ...dayReturns.map((entry) => ({
      stamp: `D${String(entry.day).padStart(3, "0")}`,
      kind: "return" as const,
      text: `RETURN DUE · ${entry.title}`,
      tone: "text-primary",
    })),
    // A promise is a return that opened an obligation: it is named the day it
    // opens and never repeated, the ledger owns its life after that.
    ...source.threads.promises
      .filter((entry) => entry.openedDay === day)
      .map((entry) => ({
        stamp: `D${String(entry.openedDay).padStart(3, "0")}`,
        kind: "promise" as const,
        text: `PROMISE OPENED · ${entry.title}`,
        tone: "text-primary",
      })),
  ];

  return {
    beats: dayEvents.length,
    orders: dayOrders.length,
    returns: dayReturns.length,
    promises,
    open,
    lastStep: source.lastStep,
    wire,
  };
}
