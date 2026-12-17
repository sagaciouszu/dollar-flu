import { mapPins, newestPinByPatch, pinsByPatch } from "@/lib/map-pins";
import type { EventRecord } from "@/sim/types";

const record = (id: string, patch?: EventRecord["patch"]): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title: "T " + id,
  body: "",
  severity: "info",
  patch,
});

it("keeps only filed events that have a patch", () => {
  const pins = mapPins([record("a", "US-NY-NYC-MN"), record("b"), record("c", "US-NY-NYC-BK")]);
  expect(pins.map((pin) => pin.key)).toEqual(["a", "c"]);
  expect(pins[0]).toMatchObject({ patch: "US-NY-NYC-MN", title: "T a", day: 2 });
});

it("counts pins per patch", () => {
  const counts = pinsByPatch(
    mapPins([
      record("a", "US-NY-NYC-MN"),
      record("b", "US-NY-NYC-MN"),
      record("c", "US-NY-NYC-BK"),
    ]),
  );
  expect(counts.get("US-NY-NYC-MN")).toBe(2);
  expect(counts.get("US-NY-NYC-BK")).toBe(1);
});

it("keeps the newest event key per patch", () => {
  const newest = newestPinByPatch(
    mapPins([
      record("a", "US-NY-NYC-MN"),
      record("b", "US-NY-NYC-BK"),
      record("c", "US-NY-NYC-MN"),
    ]),
  );
  expect(newest.get("US-NY-NYC-MN")).toBe("c");
  expect(newest.get("US-NY-NYC-BK")).toBe("b");
});
