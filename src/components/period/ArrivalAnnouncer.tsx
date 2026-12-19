import { selectLastArrival, useSandbox } from "@/store/sandbox";

/**
 * The one polite live region for arrivals: a new file is announced once, by
 * title and day, and the next arrival reuses the same region. The condition
 * ladder owns its own announcement; this one never speaks for it.
 */
export function ArrivalAnnouncer() {
  const arrival = useSandbox(selectLastArrival);
  return (
    <p className="sr-only" role="status" aria-atomic="true">
      {arrival ? `New file: ${arrival.title}, D${arrival.day}.` : ""}
    </p>
  );
}
