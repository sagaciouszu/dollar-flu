import { selectLastArrival, useSandbox } from "@/store/sandbox";

/**
 * The one polite live region for arrivals: a new file is announced once, by
 * title and day, and the next arrival reuses the same region. The condition
 * ladder owns its own announcement; this one never speaks for it.
 */
export function ArrivalAnnouncer() {
  const arrival = useSandbox(selectLastArrival);
  // The batch that landed, not the unread backlog: dequeuing a file must not
  // re-announce or change the count.
  const queued = useSandbox((s) => s.lastArrivalCount);
  // A batch announces as a batch: the newest alone would hide the others.
  const text = arrival
    ? `${queued > 1 ? `${queued} new files. Newest: ` : "New file: "}${arrival.title}, D${arrival.day}.`
    : "";
  return (
    <p className="sr-only" role="status" aria-atomic="true">
      {text}
    </p>
  );
}
