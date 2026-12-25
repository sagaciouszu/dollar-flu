/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { render, screen } from "@testing-library/react";
import { KitGallery } from "@/components/shd/kit/KitGallery";
import { isKitRoute } from "@/lib/routes";

it("detects the kit route", () => {
  expect(isKitRoute("?kit")).toBe(true);
  expect(isKitRoute("?kit=1")).toBe(true);
  expect(isKitRoute("?level=2")).toBe(false);
});

it("renders the gallery", () => {
  render(<KitGallery />);
  expect(screen.getByRole("heading", { name: /kit gallery/i })).toBeInTheDocument();
});

it("has a captioned section for every primitive from tasks 2-10", () => {
  render(<KitGallery />);
  const names = [
    "TabStrip",
    "CommandBar",
    "TransmissionFeed",
    "FeedFilter",
    "Dossier",
    "StatLine",
    "SegmentedMeter",
    "ActionRow",
    "SettingRow",
    "ChoiceControl",
    "TickSlider",
    "SegmentedBool",
    "DataList",
    "ArchiveCard",
    "ArchiveIndex",
    "GraphFrame",
    "MapInstrument",
  ];
  for (const name of names) {
    expect(screen.getByRole("heading", { name }), name).toBeInTheDocument();
  }
});

it("guards every kit animation with one reduced-motion rule", async () => {
  const css = await readFile("src/index.css", "utf8");
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*kit-anim/);
});

it("paints every bracket tick with --kit-bracket", async () => {
  const css = await readFile("src/index.css", "utf8");
  // The shared ::before/::after rule also matches "::after {", so pick the
  // per-pseudo blocks that actually declare borders.
  const blocks = [...css.matchAll(/\.shd-bracket::(before|after)\s*\{([\s\S]*?)\}/g)];
  const before = blocks
    .filter(([, pseudo, body]) => pseudo === "before" && body.includes("border-"))
    .map(([, , body]) => body)
    .join("\n");
  const after = blocks
    .filter(([, pseudo, body]) => pseudo === "after" && body.includes("border-"))
    .map(([, , body]) => body)
    .join("\n");
  expect(before).not.toBe("");
  expect(after).not.toBe("");
  expect(before).toMatch(/border-top:\s*1px solid var\(--kit-bracket\)/);
  expect(before).toMatch(/border-left:\s*1px solid var\(--kit-bracket\)/);
  expect(after).toMatch(/border-right:\s*1px solid var\(--kit-bracket\)/);
  expect(after).toMatch(/border-bottom:\s*1px solid var\(--kit-bracket\)/);
});
