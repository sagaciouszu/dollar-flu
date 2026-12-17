import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import App from "@/App";
import { BRIEFING_SEEN_KEY } from "@/lib/settings";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  useSandbox.getState().closeBriefing();
  useSandbox.getState().closeDossier();
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ playing: false, day: 0 });
});

function visibleText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;
  for (const element of clone.querySelectorAll(".sr-only, [aria-hidden='true']")) {
    element.remove();
  }
  const parts: string[] = [];
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) parts.push(walker.currentNode.textContent ?? "");
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function count(text: string, pattern: RegExp): number {
  return (text.match(pattern) ?? []).length;
}

it("states each key board fact once", () => {
  const { container } = render(<App />);
  // The empty dock's watch instrument restates the condition and Rt on
  // purpose: it is the resting readout when no file is open. The one-home
  // rule holds for the board around it, so the dock is left out of the count.
  const board = container.cloneNode(true) as HTMLElement;
  board.querySelector("#file")?.remove();
  const text = visibleText(board);

  // Advance is an action: the head control is the one way to walk. The
  // footer's key legend is a hint, not a second control.
  const advanceControls = [...container.querySelectorAll("button")].filter((button) =>
    /^advance/i.test(button.textContent ?? ""),
  );
  expect(advanceControls).toHaveLength(1);

  expect(count(text, /365 LEFT/g)).toBe(1);
  expect(count(text, /\bstrain\b/gi)).toBe(1);
  expect(count(text, /\bstrain(?:ed)\b/gi)).toBe(1);

  // Rt's number has one home: the instrument wall.
  const rt = [...container.querySelectorAll(".q-inst")]
    .find((el) => el.querySelector(".q-inst-k")?.textContent === "Rt")
    ?.querySelector(".q-inst-v")
    ?.textContent?.trim();
  expect(rt).toBeTruthy();
  const rtTokens = text.split(/\s+/).filter((token) => token === rt);
  expect(rtTokens).toHaveLength(1);
});
