import { beforeEach, expect, it } from "vitest";
import { loadArchiveUnlocks, mergeArchiveUnlocks } from "@/lib/archive-unlocks";

beforeEach(() => localStorage.removeItem("dollar-flu:archive-unlocked"));

it("files ids across calls", () => {
  mergeArchiveUnlocks(["GP-01-01"]);
  mergeArchiveUnlocks(["GP-02-01"]);
  expect([...loadArchiveUnlocks()].sort()).toEqual(["GP-01-01", "GP-02-01"]);
});

it("reads empty from corrupt storage", () => {
  localStorage.setItem("dollar-flu:archive-unlocked", "{oops");
  expect(loadArchiveUnlocks().size).toBe(0);
  expect(mergeArchiveUnlocks(["GP-01-01"]).has("GP-01-01")).toBe(true);
});
