import { expect, it } from "vitest";
import { cueNames, isMuted, playCue, setMuted } from "@/lib/audio";

it("names every interface cue", () => {
  expect(cueNames()).toEqual([
    "step",
    "transmission",
    "warning",
    "danger",
    "issue",
    "hold",
    "verdict",
  ]);
});

it("is silent and safe where Web Audio is absent", () => {
  // jsdom has no AudioContext: the cue must no-op, never throw.
  expect(() => playCue("step")).not.toThrow();
});

it("honours the mute", () => {
  setMuted(true);
  expect(isMuted()).toBe(true);
  setMuted(false);
  expect(isMuted()).toBe(false);
});
