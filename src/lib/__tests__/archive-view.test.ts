import { sortArchive, visibleArchive } from "@/lib/archive-view";
import { archiveById } from "@/sim/model/archive";

it("shows only entries activated in this run", () => {
  const entries = [archiveById("BNK-ANL-001")!, archiveById("SEL-ANL-001")!];
  expect(visibleArchive(entries, new Set(["BNK-ANL-001"])).map((e) => e.id)).toEqual([
    "BNK-ANL-001",
  ]);
  expect(visibleArchive(entries, new Set())).toHaveLength(0);
});

it("sorts by category or by chronology", () => {
  const a = { ...archiveById("BNK-ANL-001")!, id: "A", timelineOrder: 20 };
  const b = { ...archiveById("SEL-ANL-001")!, id: "B", timelineOrder: 10 };
  expect(sortArchive([a, b], "category").map((entry) => entry.id)).toEqual(["A", "B"]);
  expect(sortArchive([a, b], "chronology").map((entry) => entry.id)).toEqual(["B", "A"]);
});

it("falls back to registry order for entries without a timeline order", () => {
  const early = archiveById("BNK-ANL-001")!;
  const late = archiveById("AFT-DOC-004")!;
  expect(sortArchive([late, early], "chronology").map((entry) => entry.id)).toEqual([
    "BNK-ANL-001",
    "AFT-DOC-004",
  ]);
});

it("does not mutate the entries it is given", () => {
  const entries = [archiveById("AFT-DOC-004")!, archiveById("BNK-ANL-001")!];
  sortArchive(entries, "category");
  expect(entries.map((entry) => entry.id)).toEqual(["AFT-DOC-004", "BNK-ANL-001"]);
});
