import { expect, it } from "vitest";
import { parseProse } from "@/lib/prose-markup";

it("leaves plain text whole", () => {
  expect(parseProse("Fever. Rash. Bleeding at the gums.")).toEqual([
    { text: "Fever. Rash. Bleeding at the gums.", marks: [] },
  ]);
});

it("marks a thought, a written excerpt and emphasis", () => {
  expect(parseProse("*she reads the note*")).toEqual([
    { text: "she reads the note", marks: ["thought"] },
  ]);
  expect(parseProse("`corridors sealed`")).toEqual([
    { text: "corridors sealed", marks: ["written"] },
  ]);
  expect(parseProse("get us **all** killed")).toEqual([
    { text: "get us ", marks: [] },
    { text: "all", marks: ["strong"] },
    { text: " killed", marks: [] },
  ]);
});

it("nests marks", () => {
  expect(parseProse("*see **this** now*")).toEqual([
    { text: "see ", marks: ["thought"] },
    { text: "this", marks: ["thought", "strong"] },
    { text: " now", marks: ["thought"] },
  ]);
});

it("keeps an unpaired marker literal", () => {
  expect(parseProse("5 * 3 = 15")).toEqual([{ text: "5 * 3 = 15", marks: [] }]);
  expect(parseProse("*open and never closed")).toEqual([
    { text: "*open and never closed", marks: [] },
  ]);
});

it("does not pair across whitespace", () => {
  expect(parseProse("* a * b")).toEqual([{ text: "* a * b", marks: [] }]);
});
