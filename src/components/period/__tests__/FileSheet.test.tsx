import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { FileSheet } from "@/components/period/FileSheet";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useWatch.getState().closeReturn();
});

it("counts precluded returns on the receipt without naming them", () => {
  useSandbox.setState({
    day: 5,
    dossierEvent: null,
    resolutions: [
      {
        kind: "order",
        key: "o1",
        directiveId: "mask-up",
        day: 5,
        level: 2,
        label: "Masks mandated",
        eventId: "e1",
      },
    ],
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "own",
          dueDay: 15,
          flagId: "masks-mandated",
          title: "The mask order lapses",
          body: "",
          severity: "info",
          level: 2,
        },
        {
          id: "closed",
          dueDay: 9,
          flagId: "cases-isolated",
          title: "LEAK CANARY RETURN",
          body: "",
          severity: "info",
          level: 2,
          excludesFlag: "masks-mandated",
        },
      ],
    },
  });
  render(<FileSheet />);
  expect(screen.getByText("PRECLUDES")).toBeInTheDocument();
  expect(screen.getByText("1 SCHEDULED RETURN")).toBeInTheDocument();
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
});

it("opens the order ladder as a bottom sheet on a phone, keeping the issue bar (desktop)", async () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) =>
    ({
      matches: query === "(max-width: 480px), (pointer: coarse) and (max-height: 500px)",
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
  try {
    useSandbox.getState().advanceDays(3);
    const first = useSandbox.getState().events.find((event) => (event.actions?.length ?? 0) > 0);
    expect(first).toBeDefined();
    useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
    render(<FileSheet />);
    // The ladder waits in the sheet; the issue control stays pinned.
    expect(screen.queryByTestId("order-card")).toBeNull();
    expect(screen.getByTestId("issue-bar")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /orders.*options/i }));
    expect(screen.getByTestId("order-card")).toBeInTheDocument();
    // While the sheet is open its own issue bar is the only one.
    expect(screen.getAllByTestId("issue-bar")).toHaveLength(1);
  } finally {
    window.matchMedia = original;
  }
});

it("offers no 'set the map' link: the map rail is the control", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  render(<FileSheet />);
  expect(screen.queryByRole("button", { name: /set the map/i })).not.toBeInTheDocument();
});

it("prints on the terminal ground, not on paper", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  const { container } = render(<FileSheet />);
  expect(container.querySelector(".op-sheet")).not.toBeNull();
  expect(container.querySelector(".op-paper-scope")).toBeNull();
  expect(container.ownerDocument.documentElement.outerHTML).not.toMatch(/op-paper/);
});

it("reads as a readout: severity word, field rows, no FOUO stamp", () => {
  useSandbox.getState().advanceDays(3);
  const first = useSandbox.getState().events.find((event) => event.patch);
  expect(first).toBeDefined();
  useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
  const { container } = render(<FileSheet />);
  // One severity language with the feed since batch 11.
  expect(screen.getByText(/INFO|WARNING|DANGER/)).toBeInTheDocument();
  expect(container.querySelectorAll(".op-sh-fields dt").length).toBeGreaterThan(0);
  // The FOUO // SHD EYES stamp lives only on the design-lab board; the
  // production sheet foot carries no classification stamp or end mark.
  expect(screen.queryByText(/FOUO/)).toBeNull();
  expect(screen.queryByText("END OF FILE")).toBeNull();
  expect(container.querySelector(".op-sh-class")).toBeNull();
  expect(container.querySelector(".op-sh-end")).toBeNull();
});

it("lists a related file only once its archive entry is filed", () => {
  useSandbox.getState().advanceDays(1);
  const base = useSandbox.getState().events[0];
  const note = {
    ...base,
    id: "triage-note",
    repeatKey: undefined,
    archiveId: "BNK-DOC-004",
    related: ["BNK-ANL-001", "SEL-DOC-002"],
  };
  useSandbox.setState({ events: [note] });
  useSandbox.getState().openDossier("triage-note");
  render(<FileSheet />);
  // Neither related entry is filed yet, so no link may lead into the archive.
  expect(screen.queryAllByRole("button", { name: /read the related file/i })).toHaveLength(0);
  expect(screen.getByRole("button", { name: /read the archive entry/i })).toBeInTheDocument();
});

it("opens the related file's own archive entry once filed", () => {
  useSandbox.getState().advanceDays(1);
  const base = useSandbox.getState().events[0];
  const note = {
    ...base,
    id: "triage-note",
    repeatKey: undefined,
    archiveId: "BNK-DOC-004",
    related: ["BNK-ANL-001", "SEL-DOC-002"],
  };
  useSandbox.setState({
    events: [note, { ...note, id: "filed-note", archiveId: "BNK-ANL-001", related: undefined }],
  });
  useSandbox.getState().openDossier("triage-note");
  render(<FileSheet />);
  const links = screen.getAllByRole("button", { name: /read the related file/i });
  expect(links).toHaveLength(1);
  fireEvent.click(links[0]);
  expect(useSandbox.getState().archiveOpen).toBe(true);
  expect(useSandbox.getState().archiveEntry).toBe("BNK-ANL-001");
});

it("opens the order ladder as a bottom sheet on a phone, keeping the issue bar", async () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) =>
    ({
      matches: query === "(max-width: 480px), (pointer: coarse) and (max-height: 500px)",
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
  try {
    useSandbox.getState().advanceDays(3);
    const first = useSandbox.getState().events.find((event) => (event.actions?.length ?? 0) > 0);
    expect(first).toBeDefined();
    useSandbox.getState().openDossier(first?.repeatKey ?? first?.id ?? "");
    render(<FileSheet />);
    // The ladder waits in the sheet; the issue control stays pinned.
    expect(screen.queryByTestId("order-card")).toBeNull();
    expect(screen.getByTestId("issue-bar")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /orders.*options/i }));
    expect(screen.getByTestId("order-card")).toBeInTheDocument();
    // While the sheet is open its own issue bar is the only one.
    expect(screen.getAllByTestId("issue-bar")).toHaveLength(1);
  } finally {
    window.matchMedia = original;
  }
});

it("the return page renders on the terminal ground too", () => {
  useWatch.getState().openReturn("return-none");
  const { container } = render(<FileSheet />);
  expect(container.querySelector(".op-sheet")).not.toBeNull();
  expect(container.ownerDocument.documentElement.outerHTML).not.toMatch(/op-paper/);
});
