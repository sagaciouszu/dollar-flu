import { nextBeat } from "@/lib/live-beat";

const base = { resolutions: [], scheduled: [], day: 6, engineDay: 6 };

it("disables advance while an open decision with orders is unstamped", () => {
  expect(
    nextBeat({ ...base, ended: false, openEvent: { id: "e1", actions: ["surge-beds"] } }),
  ).toEqual({ kind: "advance", label: "Advance", disabled: true });
});

it("enables advance once the open decision is stamped", () => {
  expect(
    nextBeat({
      ...base,
      ended: false,
      openEvent: { id: "e1", actions: ["surge-beds"] },
      resolutions: [{ eventId: "e1", day: 6 }],
    }),
  ).toEqual({ kind: "advance", label: "Advance · sweep D7", disabled: false });
});

it("does not gate a read-only transmission", () => {
  expect(nextBeat({ ...base, ended: false, openEvent: { id: "e1" } }).disabled).toBe(false);
});

it("names the next scheduled return after the sweep", () => {
  expect(
    nextBeat({
      ...base,
      day: 7,
      engineDay: 7,
      ended: false,
      resolutions: [{ eventId: "e1", day: 6 }],
      scheduled: [{ dueDay: 9 }, { dueDay: 12 }],
    }),
  ).toEqual({ kind: "advance", label: "Advance · D9", disabled: false });
});

it("falls back to a plain day when nothing is scheduled", () => {
  expect(nextBeat({ ...base, ended: false })).toEqual({
    kind: "advance",
    label: "Advance day",
    disabled: false,
  });
});

it("becomes rewind once the run has ended", () => {
  expect(nextBeat({ ...base, ended: true })).toEqual({
    kind: "rewind",
    label: "Rewind",
    disabled: false,
  });
});
