import { advanceDarkZone, darkZoneReading, initialDarkZone } from "@/lib/dark-zone";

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

it("an extraction needs a supply and a hold changes nothing", () => {
  let state = initialDarkZone();
  const refused = advanceDarkZone(state, { ...quiet, extract: true });
  expect(refused.supplies).toBe(0);
  expect(refused.contamination).toBeGreaterThanOrEqual(state.contamination);
  state = advanceDarkZone(state, { ...quiet, sendSupplies: true });
  const held = advanceDarkZone(state, { ...quiet, hold: true });
  expect(held.contamination).toBeGreaterThanOrEqual(state.contamination);
  const pulled = advanceDarkZone(state, { ...quiet, extract: true });
  expect(pulled.supplies).toBeLessThan(state.supplies);
});

it("the gate is a one-way trade: open leaks travel, sealed does not", () => {
  expect(
    darkZoneReading(advanceDarkZone(initialDarkZone(), { ...quiet, gate: "open" })).travelLeak,
  ).toBe(0.25);
  expect(
    darkZoneReading(advanceDarkZone(initialDarkZone(), { ...quiet, gate: "supply" })).travelLeak,
  ).toBe(0.05);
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
});
