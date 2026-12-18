import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { axe } from "vitest-axe";
import App from "@/App";
import { BRIEFING_SEEN_KEY } from "@/lib/settings";
import { clearTelemetry, dumpTelemetry } from "@/lib/telemetry";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

beforeEach(() => {
  // jsdom has no layout: the log calls scrollIntoView on the focused row.
  Element.prototype.scrollIntoView = vi.fn();
  // The briefing opens on first load; tests other than that one start past it.
  window.localStorage.setItem(BRIEFING_SEEN_KEY, "1");
  useSandbox.getState().closeBriefing();
  useSandbox.getState().closeDossier();
  useSandbox.setState({ lastArrivalKey: null });
});

it("renders the brand", () => {
  render(<App />);
  expect(screen.getByText(/Dollar Flu/i)).toBeInTheDocument();
  expect(screen.getByText(/Dollar Flu/i)).toBeInTheDocument();
});

it("records playtest telemetry when a decision opens", () => {
  clearTelemetry();
  const event: EventRecord = { ...ONE_FEED_EVENT, id: "telemetry-event", title: "Telemetry event" };
  useSandbox.setState({ events: [event], dossierEvent: null, focusedEvent: null, day: 1 });
  const view = render(<App />);
  act(() => useSandbox.getState().openDossier("telemetry-event"));
  const entries = dumpTelemetry();
  expect(
    entries.some((entry) => entry.kind === "dossier-open" && entry.detail.id === "telemetry-event"),
  ).toBe(true);
  view.unmount();
  clearTelemetry();
});

it("opens the field briefing once, on the first load", () => {
  window.localStorage.removeItem(BRIEFING_SEEN_KEY);
  const first = render(<App />);
  expect(screen.getByText("FIELD BRIEFING")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /close briefing/i }));
  expect(screen.queryByText("FIELD BRIEFING")).not.toBeInTheDocument();
  first.unmount();
  render(<App />);
  expect(screen.queryByText("FIELD BRIEFING")).not.toBeInTheDocument();
});

it("has no detectable accessibility violations on the board", async () => {
  const { container } = render(<App />);
  expect(await axe(container)).toHaveNoViolations();
});

it("links the build number to its commit", () => {
  render(<App />);
  const link = screen.getByRole("link", { name: /^v\d+\.\d+\.\d+$/ });
  expect(link).toHaveAttribute("href", expect.stringContaining("/commit/"));
  expect(link.getAttribute("href")).toContain("github.com/sagaciouszu/dollar-flu");
});

it("opens the event page in decision mode when a dossier opens", () => {
  useSandbox.getState().start(PRESETS.canon);
  const event: EventRecord = {
    id: "decision-event",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [event],
    dossierEvent: "decision-event",
    focusedEvent: "decision-event",
    day: 1,
    railTab: "inbox",
  });
  render(<App />);
  // The bay owns the order card; the archive is reached from the run menu.
  expect(screen.getByTestId("order-card")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /run menu/i })).toBeInTheDocument();
  // The log is not mounted a second time under the decision page.
  expect(screen.queryAllByRole("tablist", { name: /filter transmissions/i })).toHaveLength(0);
  useSandbox.getState().closeDossier();
});

it("moves focus into the decision and back to its invoker", () => {
  useSandbox.getState().start(PRESETS.canon);
  const event: EventRecord = { ...ONE_FEED_EVENT, id: "focus-event", title: "Focus event" };
  useSandbox.setState({ events: [event], dossierEvent: null, focusedEvent: null, day: 1 });
  const opener = document.createElement("button");
  document.body.appendChild(opener);
  opener.focus();
  render(<App />);
  act(() => useSandbox.getState().openDossier("focus-event"));
  expect(document.activeElement?.id).toBe("decision-title");
  act(() => useSandbox.getState().closeDossier());
  expect(document.activeElement).toBe(opener);
  opener.remove();
});

const ONE_FEED_EVENT: EventRecord = {
  id: "one-feed-event",
  day: 1,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "One feed",
  body: "Only one stream renders.",
  severity: "warning",
};

it("keeps the aging tray when the dock is empty", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [ONE_FEED_EVENT],
    dossierEvent: null,
    focusedEvent: null,
    day: 1,
  });
  render(<App />);
  expect(screen.getByRole("button", { name: /^queue\b/i })).toBeInTheDocument();
  // The empty dock carries no page: no clear desk and no day report.
  expect(screen.queryByTestId("idle-bay")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Day report")).not.toBeInTheDocument();
});

it("keeps the aging tray beside the decision when a decision is open", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [ONE_FEED_EVENT],
    dossierEvent: "one-feed-event",
    focusedEvent: "one-feed-event",
    day: 1,
  });
  render(<App />);
  expect(screen.getByTestId("event-hero")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^queue\b/i })).toBeInTheDocument();
  useSandbox.getState().closeDossier();
});

it("shows the watch instrument when nothing is open", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [ONE_FEED_EVENT],
    dossierEvent: null,
    focusedEvent: null,
    day: 1,
  });
  useWatch.setState({ desk: "file", view: { kind: "file" } });
  render(<App />);
  expect(screen.getByLabelText("Watch instrument")).toBeInTheDocument();
  expect(screen.queryByText(/desk clear/i)).not.toBeInTheDocument();
});

it("keeps a return page in the dock when no dossier is open", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ events: [], dossierEvent: null, focusedEvent: null, day: 1 });
  useWatch.setState({ desk: "file", view: { kind: "return", key: "return-missing" } });
  render(<App />);
  expect(screen.getByLabelText("Return")).toBeInTheDocument();
  expect(screen.queryByLabelText("Watch instrument")).not.toBeInTheDocument();
  useWatch.setState({ view: { kind: "file" } });
});

it("brings the open event back when the queue is toggled closed", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [ONE_FEED_EVENT],
    dossierEvent: "one-feed-event",
    focusedEvent: "one-feed-event",
    day: 1,
  });
  useWatch.setState({ desk: "file", view: { kind: "file" } });
  render(<App />);
  const queue = screen.getByRole("button", { name: /^queue\b/i });
  fireEvent.click(queue);
  expect(screen.getByRole("heading", { name: "The queue" })).toBeInTheDocument();
  fireEvent.click(queue);
  expect(screen.getByTestId("event-hero")).toHaveTextContent("One feed");
  useSandbox.getState().closeDossier();
});

it("brings the watch instrument back when the queue is toggled closed", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [ONE_FEED_EVENT],
    dossierEvent: null,
    focusedEvent: null,
    day: 1,
  });
  useWatch.setState({ desk: "file", view: { kind: "file" } });
  render(<App />);
  const queue = screen.getByRole("button", { name: /^queue\b/i });
  fireEvent.click(queue);
  expect(screen.getByRole("heading", { name: "The queue" })).toBeInTheDocument();
  fireEvent.click(queue);
  expect(screen.getByLabelText("Watch instrument")).toBeInTheDocument();
});

it("closes the dossier after a digit order and keeps the record", () => {
  useSandbox.getState().start(PRESETS.canon);
  const digitEvent: EventRecord = {
    id: "digit-event",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [digitEvent],
    dossierEvent: "digit-event",
    focusedEvent: "digit-event",
    day: 1,
    railTab: "inbox",
  });
  render(<App />);
  fireEvent.keyDown(window, { key: "1" });
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
  expect(useSandbox.getState().selectedOrder).toBe("surge-beds");
  fireEvent.keyDown(window, { key: "Enter" });
  expect(useSandbox.getState().dossierEvent).toBeNull();
  expect(useSandbox.getState().resolutions).toHaveLength(1);
});

it("does not issue an order or a hold at world level", () => {
  window.history.replaceState({}, "", "/");
  useSandbox.getState().start(PRESETS.canon);
  const digitEvent: EventRecord = {
    id: "digit-event",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    level: 0,
    events: [digitEvent],
    dossierEvent: "digit-event",
    focusedEvent: "digit-event",
    day: 1,
    railTab: "inbox",
  });
  render(<App />);
  fireEvent.keyDown(window, { key: "1" });
  fireEvent.keyDown(window, { key: "0" });
  expect(useSandbox.getState().dossierEvent).not.toBeNull();
  expect(useSandbox.getState().resolutions).toHaveLength(0);
  useSandbox.setState({ level: 2, dossierEvent: null });
  window.history.replaceState({}, "", "/");
});

it("closes the dossier after a hold shortcut", () => {
  useSandbox.getState().start(PRESETS.canon);
  const digitEvent: EventRecord = {
    id: "digit-event",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [digitEvent],
    dossierEvent: "digit-event",
    focusedEvent: "digit-event",
    day: 1,
    railTab: "inbox",
  });
  render(<App />);
  fireEvent.keyDown(window, { key: "0" });
  expect(useSandbox.getState().dossierEvent).toBeNull();
  expect(
    useSandbox
      .getState()
      .resolutions.some((entry) => entry.eventId === "digit-event" && entry.kind === "hold"),
  ).toBe(true);
});

it("advances the day with Space only once the decision is stamped", () => {
  useSandbox.getState().start(PRESETS.canon);
  const digitEvent: EventRecord = {
    id: "space-event",
    day: 1,
    level: 2,
    patch: "US-NY-NYC-MN",
    title: "ER overwhelmed",
    body: "Beds are full.",
    severity: "danger",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [digitEvent],
    dossierEvent: "space-event",
    focusedEvent: "space-event",
    day: 1,
    autoAdvance: false,
  });
  render(<App />);
  const before = useSandbox.getState().engine.day;
  fireEvent.keyDown(window, { key: " " });
  expect(useSandbox.getState().engine.day).toBe(before);

  act(() => {
    useSandbox.getState().holdEvent("space-event");
  });
  fireEvent.keyDown(window, { key: " " });
  expect(useSandbox.getState().engine.day).toBe(before + 1);
  useSandbox.getState().closeDossier();
  useSandbox.setState({ autoAdvance: true });
});

it("rewinds an ended run in place with R", () => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.getState().advanceDays(3);
  useSandbox.setState({ runEnd: "horizon", verdictOpen: false });
  render(<App />);
  fireEvent.keyDown(window, { key: "r" });
  expect(useSandbox.getState().day).toBe(0);
  expect(useSandbox.getState().runEnd).toBeNull();
  expect(useSandbox.getState().verdictOpen).toBe(false);
});

it("walks the watch line with Space instead of toggling the clock", () => {
  useSandbox.getState().advanceDays(8);
  useSandbox.setState({ playing: false, held: false, dossierEvent: null });
  // The head starts from a known hour: the walk may stop on a backlog event
  // stamped at the hour it already sits on, which would not move it forward.
  useWatch.getState().setHour(0);
  render(<App />);
  const before = useSandbox.getState().day * 24 + useWatch.getState().hour;
  fireEvent.keyDown(window, { key: " " });
  expect(useSandbox.getState().playing).toBe(false);
  const after = useSandbox.getState().day * 24 + useWatch.getState().hour;
  expect(after).toBeGreaterThan(before);
});

it("keeps the open event on the file when the day closes, never a day report", () => {
  window.history.replaceState({}, "", "/");
  useSandbox.getState().start(PRESETS.canon);
  const kept: EventRecord = {
    ...ONE_FEED_EVENT,
    id: "kept-event",
    title: "Kept event",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    events: [kept],
    dossierEvent: "kept-event",
    focusedEvent: "kept-event",
  });
  render(<App />);
  const before = useSandbox.getState().day;
  act(() => useSandbox.getState().stepOnce());
  expect(useSandbox.getState().day).toBe(before + 1);
  expect(screen.getByTestId("event-hero")).toHaveTextContent("Kept event");
  expect(screen.queryByLabelText("Day report")).not.toBeInTheDocument();
});

it("answers an order with the receipt in the dock and leaves the map patch alone", () => {
  window.history.replaceState({}, "", "/");
  useSandbox.getState().start(PRESETS.canon);
  const order: EventRecord = {
    ...ONE_FEED_EVENT,
    id: "receipt-event",
    title: "Receipt event",
    patch: "US-NY-NYC-MN",
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    autoAdvance: false,
    events: [order],
    dossierEvent: "receipt-event",
    focusedEvent: "receipt-event",
    railTab: "inbox",
  });
  useSandbox.getState().selectPatch("US-NY-NYC-BK");
  render(<App />);
  fireEvent.keyDown(window, { key: "1" });
  fireEvent.keyDown(window, { key: "Enter" });
  expect(screen.getByText(/ORDER RECEIPT/)).toBeInTheDocument();
  expect(screen.getByText("STAND UP EMERGENCY BEDS")).toBeInTheDocument();
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-BK");
  useSandbox.setState({ autoAdvance: true });
});
