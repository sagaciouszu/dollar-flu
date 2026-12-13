import { readFileSync } from "node:fs";
import { act, render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import App from "@/App";
import { DayReport } from "@/components/command/DayReport";
import { SystemCallout } from "@/components/command/SystemCallout";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  useSandbox.setState({
    lastCallout: { day: 3, text: "Condition strained.", tone: "warning" },
    lastStep: {
      day: 3,
      active: 120,
      activeDelta: 12,
      hospitalized: 8,
      hospitalizedDelta: 2,
      deaths: 1,
      deathsDelta: 1,
      newEvents: 1,
    },
  });
});

it("renders the callout and the report as the sequenced beat", () => {
  render(
    <>
      <SystemCallout />
      <DayReport />
    </>,
  );
  expect(document.querySelector(".beat-callout")).not.toBeNull();
  expect(document.querySelector(".beat-report")).not.toBeNull();
  // The delays are CSS timing the DOM cannot run in jsdom: the stylesheet is
  // the one place they live, read after the components render their classes.
  const css = readFileSync("src/index.css", "utf8");
  expect(css).toMatch(/\.beat-callout\s*\{[^}]*animation-delay:\s*120ms/);
  expect(css).toMatch(/\.beat-report\s*\{[^}]*animation-delay:\s*240ms/);
});

it("restarts the day sweep on a new day", () => {
  render(<App />);
  const before = document.querySelector(".day-sweep");
  expect(before).not.toBeNull();
  act(() => useSandbox.getState().stepOnce());
  expect(document.querySelector(".day-sweep")).not.toBe(before);
});
