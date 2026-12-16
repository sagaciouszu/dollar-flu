import { beforeEach, expect, it } from "vitest";
import { loadArchiveUnlocks, mergeArchiveUnlocks } from "@/lib/archive-unlocks";

beforeEach(() => localStorage.removeItem("dollar-flu:archive-unlocked"));

it("files ids across calls", () => {
  mergeArchiveUnlocks(["BNK-ANL-001"]);
  mergeArchiveUnlocks(["SEL-ANL-001"]);
  expect([...loadArchiveUnlocks()].sort()).toEqual(["BNK-ANL-001", "SEL-ANL-001"]);
});

it("reads empty from corrupt storage", () => {
  localStorage.setItem("dollar-flu:archive-unlocked", "{oops");
  expect(loadArchiveUnlocks().size).toBe(0);
  expect(mergeArchiveUnlocks(["BNK-ANL-001"]).has("BNK-ANL-001")).toBe(true);
});
