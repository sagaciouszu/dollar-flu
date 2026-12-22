import { beforeEach, expect, it } from "vitest";
import { loadArchiveNotes, saveArchiveNote } from "@/lib/archive-notes";

beforeEach(() => localStorage.removeItem("dollar-flu:archive-notes"));

it("files a note per entry and keeps them across reads", () => {
  saveArchiveNote("BNK-ANL-001", "The bills are the vector.");
  saveArchiveNote("DRK-DOC-031", "The books ran out.");
  expect(loadArchiveNotes()).toEqual({
    "BNK-ANL-001": "The bills are the vector.",
    "DRK-DOC-031": "The books ran out.",
  });
});

it("removes a note when it is blank", () => {
  saveArchiveNote("BNK-ANL-001", "kept");
  saveArchiveNote("BNK-ANL-001", "   ");
  expect(loadArchiveNotes()).toEqual({});
});

it("reads empty from corrupt or older storage", () => {
  localStorage.setItem("dollar-flu:archive-notes", "{oops");
  expect(loadArchiveNotes()).toEqual({});
  localStorage.setItem(
    "dollar-flu:archive-notes",
    JSON.stringify({ version: 0, notes: { "BNK-ANL-001": "old" } }),
  );
  expect(loadArchiveNotes()).toEqual({});
  localStorage.setItem("dollar-flu:archive-notes", JSON.stringify([1, 2]));
  expect(loadArchiveNotes()).toEqual({});
});
