import { render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import App from "@/App";
import { ReturnPage } from "@/components/command/ReturnPage";
import type { ConditionState } from "@/lib/condition";
import { nextHorizon } from "@/lib/horizon";
import { buildSessionTape } from "@/lib/session-tape";
import { BRIEFING_SEEN_KEY } from "@/lib/settings";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

const CANARY = "LEAK CANARY TITLE";
const CANARY_BODY = "LEAK CANARY BODY";
const CANARY_ARCHIVE = "SEL-DOC-006";

const CALM: ConditionState = {
  id: "stable",
  label: "STABLE",
  glyph: "●",
  tone: "default",
  cause: null,
  daysToFailure: null,
};

const future = {
  id: "future-return",
  dueDay: 9,
  flagId: "future-flag",
  title: CANARY,
  body: CANARY_BODY,
  severity: "info" as const,
  level: 2 as const,
  archiveId: CANARY_ARCHIVE,
};

beforeEach(() => {
  window.localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  useSandbox.getState().closeBriefing();
  useSandbox.getState().closeDossier();
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    day: 0,
    playing: false,
    dossierEvent: null,
    threads: { ...EMPTY_THREADS, scheduled: [future] },
  });
});

it("never prints a future transmission's title, text or archive id on the board", () => {
  render(<App />);
  const text = document.body.textContent ?? "";
  expect(text).not.toContain(CANARY);
  expect(text).not.toContain(CANARY_BODY);
  expect(text).not.toContain(CANARY_ARCHIVE);
  const labels = [...document.querySelectorAll("[aria-label], [title], [aria-valuetext]")]
    .map(
      (element) =>
        `${element.getAttribute("aria-label") ?? ""} ${element.getAttribute("title") ?? ""} ${element.getAttribute("aria-valuetext") ?? ""}`,
    )
    .join(" ");
  expect(labels).not.toContain(CANARY);
});

it("seals a return page that is still ahead of the head", () => {
  const { container } = render(<ReturnPage returnKey="return-future-return" />);
  expect(container.textContent).toContain("SEALED");
  expect(container.textContent).not.toContain(CANARY);
  expect(container.textContent).not.toContain(CANARY_BODY);
  expect(container.textContent).not.toContain(CANARY_ARCHIVE);
});

it("masks a future echo on the tape model", () => {
  const tape = buildSessionTape({
    events: [],
    resolutions: [],
    threads: { ...EMPTY_THREADS, scheduled: [future] },
    queue: [],
    day: 0,
    engineDay: 0,
    horizon: 365,
    openEventKey: null,
  });
  const echo = tape.pips.find((pip) => pip.kind === "echo");
  expect(echo).toBeDefined();
  expect(echo?.label).not.toContain(CANARY);
  expect(echo?.cause).toBeNull();
});

it("names a scheduled transmission on the horizon by its time, not its title", () => {
  const next = nextHorizon({
    day: 0,
    interventions: [],
    scheduled: [{ dueDay: 5, title: CANARY }],
    condition: CALM,
    activeFlags: new Set(),
  });
  expect(next?.label).toBe("TRANSMISSION SCHEDULED");
});

it("seals a return whose gate has closed instead of naming it", () => {
  useSandbox.setState({
    day: 20,
    threads: {
      ...EMPTY_THREADS,
      scheduled: [{ ...future, dueDay: 9, requiresFlag: "future-flag" }],
    },
  });
  const { container } = render(<ReturnPage returnKey="return-future-return" />);
  expect(container.textContent).toContain("PRECLUDED");
  expect(container.textContent).not.toContain(CANARY);
  expect(container.textContent).not.toContain(CANARY_BODY);
  expect(container.textContent).not.toContain(CANARY_ARCHIVE);
});

it("keeps a precluded return's title off the tape", () => {
  const tape = buildSessionTape({
    events: [],
    resolutions: [],
    threads: {
      ...EMPTY_THREADS,
      closures: [
        {
          id: "closed-return",
          title: CANARY,
          flagId: "future-flag",
          day: 2,
          cause: "Mask mandate",
        },
      ],
    },
    queue: [],
    day: 3,
    engineDay: 3,
    horizon: 365,
    openEventKey: null,
  });
  const echo = tape.pips.find((pip) => pip.kind === "echo");
  expect(echo).toBeDefined();
  expect(echo?.precluded).toBe(true);
  expect(echo?.label).not.toContain(CANARY);
});
