import { advanceDarkZone, darkZoneReading, initialDarkZone, lostZoneSpill } from "@/lib/dark-zone";

const quiet = { activeInside: 0 };

it("starts sealed and nominal, holding", () => {
  const state = initialDarkZone();
  expect(state.gate).toBe("sealed");
  expect(darkZoneReading(state).rung).toBe("holding");
  expect(darkZoneReading(state).travelLeak).toBe(0);
});

it("contamination rises with active cases inside and falls with supplies", () => {
  let state = initialDarkZone();
  state = advanceDarkZone(state, { ...quiet, activeInside: 50_000 });
  expect(state.contamination).toBeCloseTo(5, 6);
  state = advanceDarkZone(state, { ...quiet, sendSupplies: true });
  // Two delivered, one used: supplies net +1, contamination -4 (plus the day's rise).
  expect(state.supplies).toBeCloseTo(1, 6);
  expect(state.contamination).toBeLessThan(2);
});

it("an extraction is rare: it needs three supplies, and a hold changes nothing", () => {
  let state = initialDarkZone();
  const refused = advanceDarkZone(state, { ...quiet, extract: true });
  expect(refused.supplies).toBe(0);
  expect(refused.contamination).toBeGreaterThanOrEqual(state.contamination);
  state = advanceDarkZone(state, { ...quiet, sendSupplies: true });
  expect(state.supplies).toBeCloseTo(1, 6);
  // One banked supply is still far too poor for the armoured run.
  const tooPoor = advanceDarkZone(state, { ...quiet, extract: true });
  expect(tooPoor.supplies).toBeCloseTo(state.supplies, 6);
  const held = advanceDarkZone(state, { ...quiet, hold: true });
  expect(held.contamination).toBeGreaterThanOrEqual(state.contamination);
  state = advanceDarkZone(state, { ...quiet, sendSupplies: true });
  state = advanceDarkZone(state, { ...quiet, sendSupplies: true });
  expect(state.supplies).toBeCloseTo(3, 6);
  const pulled = advanceDarkZone(state, { ...quiet, extract: true });
  expect(pulled.supplies).toBe(0);
});

it("looking away spoils a banked supply at the checkpoint", () => {
  let state = advanceDarkZone(initialDarkZone(), { ...quiet, sendSupplies: true });
  expect(state.supplies).toBeCloseTo(1, 6);
  state = advanceDarkZone(state, { ...quiet, neglect: true });
  expect(state.supplies).toBe(0);
});

it("the gate never opens for passage: supply leaks a little, sealed does not", () => {
  expect(
    darkZoneReading(advanceDarkZone(initialDarkZone(), { ...quiet, gate: "supply" })).travelLeak,
  ).toBe(0.05);
});

it("spills contact around a lost zone for a month, then stops", () => {
  expect(lostZoneSpill(0)).toBe(1);
  expect(lostZoneSpill(1)).toBe(1.2);
  expect(lostZoneSpill(30)).toBe(1.2);
  expect(lostZoneSpill(31)).toBe(1);
});

it("is lost at full contamination and stabilises after ten quiet days", () => {
  let lost = initialDarkZone();
  lost = advanceDarkZone({ ...lost, contamination: 99 }, { ...quiet, activeInside: 200_000 });
  expect(lost.lost).toBe(true);
  expect(darkZoneReading(lost).rung).toBe("lost");

  let held = initialDarkZone();
  for (let day = 0; day < 10; day++) held = advanceDarkZone(held, quiet);
  expect(held.stabilised).toBe(true);
  expect(darkZoneReading(held).rung).toBe("stable");

  // A stable zone that is then overwhelmed loses the stabilisation too.
  const overwhelmed = advanceDarkZone(
    { ...held, contamination: 99 },
    { ...quiet, activeInside: 200_000 },
  );
  expect(overwhelmed.lost).toBe(true);
  expect(overwhelmed.stabilised).toBe(false);
  expect(darkZoneReading(overwhelmed).rung).toBe("lost");
});
