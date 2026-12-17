import { hourOf } from "@/sim/time";
import type { SandboxState } from "@/store/sandbox";

/** What a tally reads: the run fields a day's derivation needs. */
export type TallySource = Pick<
  SandboxState,
  "events" | "resolutions" | "threads" | "lastStep" | "level"
>;

/** One line of the day's wire, stamped for the strip and toned for the text. */
export interface DayTallyRow {
  stamp: string;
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
        text: entry.title,
        tone: "text-foreground",
      }))
      .sort((a, b) => a.stamp.localeCompare(b.stamp)),
    ...dayOrders.map((entry) => ({
      stamp: `D${String(entry.day).padStart(3, "0")}`,
      text: `${entry.kind === "hold" ? "HELD" : "ISSUED"} · ${entry.label}`,
      tone: "text-primary",
    })),
    ...dayReturns.map((entry) => ({
      stamp: `D${String(entry.day).padStart(3, "0")}`,
      text: `RE: ${entry.title}`,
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
