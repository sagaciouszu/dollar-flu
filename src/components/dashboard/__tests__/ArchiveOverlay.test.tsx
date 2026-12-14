import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { ArchiveOverlay } from "@/components/dashboard/ArchiveOverlay";
import { DossierBody } from "@/components/dashboard/EventDossier";
import { CURRENT_VERSION, decodeShareCode, encodeShareCode } from "@/lib/scenario";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const archiveEvent = (archiveId: string): EventRecord => ({
  id: `archive-${archiveId}`,
  day: 0,
  level: 2,
  title: archiveId,
  body: "",
  severity: "info",
  archiveId,
});

const archiveEvents = (ids: string[]): EventRecord[] => ids.map(archiveEvent);

beforeEach(() => {
  // The cross-run codex lives in storage; each test starts with an empty one.
  localStorage.removeItem("dollar-flu:archive-unlocked");
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    archiveOpen: false,
    archiveEntry: null,
    dossierEvent: null,
    events: archiveEvents(ARCHIVE_ENTRIES.map((entry) => entry.id)),
  });
});

it("opens an archive entry from the overlay", () => {
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  expect(screen.getAllByText(/archive/i).length).toBeGreaterThan(0);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Cluster pattern confirmed" })).toBeInTheDocument();
  expect(
    screen.getByText(/three severe cases across two Manhattan hospitals/i),
  ).toBeInTheDocument();
});

it("does not render the archive while closed", () => {
  render(<ArchiveOverlay />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("selects another entry from the index", async () => {
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  const indexRow = document.querySelector('[data-entry-id="BNK-DOC-002"]');
  expect(indexRow).not.toBeNull();
  await userEvent.click(indexRow as HTMLElement);
  expect(useSandbox.getState().archiveEntry).toBe("BNK-DOC-002");
  expect(
    screen.getByRole("heading", { name: "Cash processing facility, fragment" }),
  ).toBeInTheDocument();
});

it("closes on escape", async () => {
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  screen.getByRole("dialog").focus();
  await userEvent.keyboard("{Escape}");
  expect(useSandbox.getState().archiveOpen).toBe(false);
});

it("renders only the entries activated in this run", () => {
  useSandbox.setState({ events: archiveEvents(["BNK-ANL-001"]) });
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  expect(screen.getByRole("heading", { name: "Cluster pattern confirmed" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /BNK-DOC-002/ })).not.toBeInTheDocument();
});

it("shows an empty state with a continue action when nothing is activated", async () => {
  useSandbox.setState({ events: [] });
  localStorage.removeItem("dollar-flu:archive-unlocked");
  useSandbox.getState().openArchive();
  render(<ArchiveOverlay />);
  expect(screen.getByText("NO ENTRIES ACTIVATED IN THIS SCENARIO")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /continue run/i }));
  expect(useSandbox.getState().archiveOpen).toBe(false);
});

it("narrows the index by search and clears back to the full list", async () => {
  const user = userEvent.setup();
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  await user.type(screen.getByRole("searchbox", { name: /search archive/i }), "cash processing");
  expect(document.querySelector('[data-entry-id="BNK-DOC-002"]')).not.toBeNull();
  expect(document.querySelector('[data-entry-id="BNK-ANL-001"]')).toBeNull();
  await user.click(screen.getByRole("button", { name: /^clear$/i }));
  expect(document.querySelector('[data-entry-id="BNK-ANL-001"]')).not.toBeNull();
});

it("shows a no-match state with a clear action", async () => {
  const user = userEvent.setup();
  useSandbox.getState().openArchive("BNK-ANL-001");
  render(<ArchiveOverlay />);
  await user.type(
    screen.getByRole("searchbox", { name: /search archive/i }),
    "no-such-entry-anywhere",
  );
  expect(screen.getByText(/no entries match/i)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /clear search/i }));
  expect(document.querySelector('[data-entry-id="BNK-ANL-001"]')).not.toBeNull();
});

it("opens the linked archive entry from an event", async () => {
  const event: EventRecord = {
    id: "e1",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    archiveId: "BNK-DOC-002",
  };
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<DossierBody event={event} />);
  await userEvent.click(screen.getByRole("button", { name: /BNK-DOC-002.*archive/i }));
  expect(useSandbox.getState().archiveOpen).toBe(true);
  expect(useSandbox.getState().archiveEntry).toBe("BNK-DOC-002");
});

it("does not leak archive state into share codes", () => {
  useSandbox.getState().openArchive("BNK-ANL-001");
  const code = encodeShareCode({
    v: CURRENT_VERSION,
    name: "x",
    createdAt: "2026-12-10",
    config: PRESETS.extrapolated,
  });
  expect(decodeShareCode(code).config).not.toHaveProperty("archiveOpen");
  expect(decodeShareCode(code).config).not.toHaveProperty("archiveEntry");
  expect(useSandbox.getState().archiveOpen).toBe(true);
  expect(ARCHIVE_ENTRIES.length).toBeGreaterThan(0);
});
