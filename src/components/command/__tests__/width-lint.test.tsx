/**
 * Static width lint: reads the Tailwind class tokens in the rendered markup and
 * fails on a fixed width wider than a supported viewport or type below the 12px
 * floor. It is a class heuristic, not a layout check: the real four-width check
 * (320, 600, 1008, 1280) was a manual browser audit recorded under docs/research.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { BriefingDialog } from "@/components/command/BriefingDialog";
import { CommandShell } from "@/components/command/CommandShell";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { ArchiveOverlay } from "@/components/dashboard/ArchiveOverlay";
import { AboutDialog } from "@/components/sandbox/AboutDialog";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const WIDTHS = [320, 600, 1008, 1280];

const BREAKPOINTS: Record<string, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  board: 1008,
};

const applies = (prefix: string | undefined, width: number): boolean => {
  if (!prefix) return true;
  if (prefix in BREAKPOINTS) return width >= BREAKPOINTS[prefix];
  const min = prefix.match(/^min-\[(\d+)px\]$/);
  return min ? width >= Number(min[1]) : true;
};

const pxOf = (value: string): number => {
  const match = value.match(/^([\d.]+)(px|rem)$/);
  if (!match) return 0;
  const size = Number(match[1]);
  return match[2] === "rem" ? size * 16 : size;
};

const lintWidths = (root: HTMLElement, width: number): void => {
  for (const element of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
    for (const token of (element.getAttribute("class") ?? "").split(/\s+/)) {
      const [prefix, ...rest] = token.split(":");
      const base = rest.join(":");
      if (!applies(rest.length > 0 ? prefix : undefined, width)) continue;
      const value = base.match(/\[([^\]]+)\]/)?.[1];
      if (!value) continue;
      if (!/^(text-|w-|min-w-|grid-cols-)/.test(base)) continue;
      for (const part of value.match(/[\d.]+(?:px|rem)/g) ?? []) {
        const size = pxOf(part);
        if (base.startsWith("text-")) {
          if (size > 0 && size < 12) {
            throw new Error(`${width}px: text below the 12px floor in "${token}"`);
          }
        } else if (size > width) {
          throw new Error(`${width}px: fixed width ${part} in "${token}"`);
        }
      }
    }
  }
};

beforeEach(() => {
  localStorage.removeItem("dollar-flu:archive-unlocked");
  useSandbox.setState({
    archiveOpen: false,
    archiveEntry: null,
    briefingOpen: false,
    keycapSheetOpen: false,
  });
});

it("keeps every shell zone inside each supported width", () => {
  const slots = {
    bar: <div>bar</div>,
    forecast: <div>forecast</div>,
    dossier: <div>dossier</div>,
    decision: <div>decision</div>,
    queue: <div>queue</div>,
    log: <div>log</div>,
    map: <div>map</div>,
    status: <div>status</div>,
    operations: <div>operations</div>,
    keys: <div>keys</div>,
  };
  for (const width of WIDTHS) {
    const { container, unmount } = render(<CommandShell {...slots} />);
    lintWidths(container, width);
    unmount();
  }
});

it("keeps the archive overlay inside a narrow viewport", () => {
  const events: EventRecord[] = ARCHIVE_ENTRIES.map((entry) => ({
    id: `archive-${entry.id}`,
    day: 0,
    level: 2,
    title: entry.id,
    body: "",
    severity: "info",
    archiveId: entry.id,
  }));
  useSandbox.setState({
    archiveOpen: true,
    archiveEntry: "BNK-ANL-001",
    events,
  });
  const { container } = render(<ArchiveOverlay />);
  const popup = screen.getByRole("dialog");
  expect(popup.className).toContain("w-[calc(100%-2rem)]");
  expect(popup.className).toMatch(/max-w-/);
  lintWidths(container, 320);
});

it("keeps the briefing inside a narrow viewport", () => {
  useSandbox.setState({ briefingOpen: true });
  const { container } = render(<BriefingDialog />);
  expect(screen.getByRole("dialog").className).toContain("w-[calc(100%-2rem)]");
  lintWidths(container, 320);
});

it("keeps the about dialog inside a narrow viewport on both views", async () => {
  const user = userEvent.setup();
  const { container } = render(<AboutDialog open onOpenChange={() => {}} />);
  expect(screen.getByRole("dialog").className).toContain("w-[calc(100%-2rem)]");
  lintWidths(container, 320);
  await user.click(screen.getByRole("tab", { name: /attribution/i }));
  lintWidths(container, 320);
});

it("keeps the controls dialog inside a narrow viewport", async () => {
  const user = userEvent.setup();
  const { container } = render(<ControlsDialog />);
  await user.click(screen.getByRole("button", { name: /controls/i }));
  expect(screen.getByRole("dialog").className).toContain("w-[calc(100%-2rem)]");
  lintWidths(container, 320);
});

it("keeps the keycap sheet inside a narrow viewport", async () => {
  const user = userEvent.setup();
  const { container } = render(<KeycapSheet mapFocused={false} />);
  await user.click(screen.getByRole("button", { name: /keyboard shortcuts/i }));
  expect(screen.getByRole("dialog").className).toContain("w-[calc(100%-2rem)]");
  lintWidths(container, 320);
});
