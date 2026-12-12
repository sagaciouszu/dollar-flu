import { sortArchive, visibleArchive } from "@/lib/archive-view";
import { archiveById } from "@/sim/model/archive";

it("shows only entries activated in this run", () => {
  const entries = [archiveById("GP-01-01")!, archiveById("GP-02-01")!];
  expect(visibleArchive(entries, new Set(["GP-01-01"])).map((e) => e.id)).toEqual(["GP-01-01"]);
  expect(visibleArchive(entries, new Set())).toHaveLength(0);
});

it("sorts by category or by chronology", () => {
  const a = { ...archiveById("GP-01-01")!, id: "A", timelineOrder: 20 };
  const b = { ...archiveById("GP-02-01")!, id: "B", timelineOrder: 10 };
  expect(sortArchive([a, b], "category").map((entry) => entry.id)).toEqual(["A", "B"]);
  expect(sortArchive([a, b], "chronology").map((entry) => entry.id)).toEqual(["B", "A"]);
});

it("falls back to registry order for entries without a timeline order", () => {
  const early = archiveById("GP-01-01")!;
  const late = archiveById("GP-06-04")!;
  expect(sortArchive([late, early], "chronology").map((entry) => entry.id)).toEqual([
    "GP-01-01",
    "GP-06-04",
  ]);
});

it("does not mutate the entries it is given", () => {
  const entries = [archiveById("GP-06-04")!, archiveById("GP-01-01")!];
  sortArchive(entries, "category");
  expect(entries.map((entry) => entry.id)).toEqual(["GP-06-04", "GP-01-01"]);
});
