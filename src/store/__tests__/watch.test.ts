import { eventKey } from "@/lib/event-key";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

const decision: EventRecord = {
  id: "gate",
  day: 2,
  level: 2,
  title: "Gate",
  body: "",
  severity: "danger",
  actions: ["surge-beds"],
};

it("crosses midnight and stops at the next event instead of filing a report", () => {
  useSandbox.getState().start(PRESETS.canon);
  useWatch.getState().setHour(23);
  useWatch.getState().walk();
  expect(useWatch.getState()).not.toHaveProperty("reportDay");
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
});

it("pauses at an open decision and never crosses past it", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ events: [decision], dossierEvent: null });
  useSandbox.getState().openDossier("gate");
  const day = useSandbox.getState().day;
  useWatch.getState().walk();
  expect(useSandbox.getState().dossierEvent).toBe("gate");
  expect(useSandbox.getState().day).toBe(day);
});

it("crosses midnight when the closed day had activity", () => {
  useSandbox.getState().start(PRESETS.canon);
  // Mark the day-0 transmissions read so the head reaches midnight.
  const read = useSandbox
    .getState()
    .events.filter((entry) => entry.day === 0)
    .map(eventKey);
  useSandbox.setState({ openedEvents: new Set(read), dossierEvent: null });
  useWatch.getState().setHour(23);
  useWatch.getState().walk();
  expect(useWatch.getState()).not.toHaveProperty("reportDay");
  expect(useSandbox.getState().day).toBeGreaterThan(0);
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
});
