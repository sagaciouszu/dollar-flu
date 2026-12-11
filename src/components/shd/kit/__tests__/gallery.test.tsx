/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { render, screen } from "@testing-library/react";
import { isKitRoute, KitGallery } from "@/components/shd/kit";

it("detects the kit route", () => {
  expect(isKitRoute("?kit")).toBe(true);
  expect(isKitRoute("?kit=1")).toBe(true);
  expect(isKitRoute("?level=2")).toBe(false);
});

it("renders the gallery", () => {
  render(<KitGallery />);
  expect(screen.getByRole("heading", { name: /kit gallery/i })).toBeInTheDocument();
});

it("guards every kit animation with one reduced-motion rule", async () => {
  const css = await readFile("src/index.css", "utf8");
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*kit-anim/);
});
