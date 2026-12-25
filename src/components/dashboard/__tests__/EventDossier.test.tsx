import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { DossierBody, EventHero } from "@/components/dashboard/EventDossier";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { resolutionOf, useSandbox } from "@/store/sandbox";

const event: EventRecord = {
  id: "e1",
  day: 1,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "ER overwhelmed",
  body: "Beds are full.",
  lore: "Analysts note the first ward closures.",
  severity: "danger",
  actions: ["surge-beds"],
};

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ events: [], dossierEvent: null, focusedEvent: null, day: 0 });
});

it("shows lore and issues a directive from the issue bar", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={event} />);
  expect(screen.getByText(/first ward closures/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /issue · stand up emergency beds/i }));
  expect(useSandbox.getState().config.interventions.some((i) => i.kind === "surge")).toBe(true);
});

it("closes the dossier after an order is issued and keeps the record", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={event} />);
  fireEvent.click(screen.getByRole("button", { name: /issue · stand up emergency beds/i }));
  expect(useSandbox.getState().dossierEvent).toBeNull();
  expect(useSandbox.getState().resolutions).toHaveLength(1);
});

it("keeps a memo return off the list once its gate has closed", () => {
  useSandbox.setState({
    events: [event],
    dossierEvent: "e1",
    focusedEvent: "e1",
    day: 1,
    resolutions: [
      {
        kind: "order",
        key: "o1",
        directiveId: "surge-beds",
        day: 1,
        level: 2,
        label: "Surge the wards",
        eventId: "e1",
      },
    ],
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "open",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "Open return",
          body: "",
          severity: "info",
          level: 2,
        },
        {
          id: "closed",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "LEAK CANARY RETURN",
          body: "",
          severity: "info",
          level: 2,
          requiresFlag: "not-in-force",
        },
      ],
    },
  });
  render(<EventHero event={event} />);
  expect(screen.getByText(/SCHEDULED RETURN · 1/)).toBeInTheDocument();
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
});

it("shows the exact Rt move for a contact order and none for a capacity order", () => {
  const contact: EventRecord = { ...event, id: "e2", actions: ["close-schools"] };
  useSandbox.setState({ events: [contact], dossierEvent: "e2", focusedEvent: "e2", day: 1 });
  const first = render(<EventHero event={contact} />);
  expect(screen.getByTestId("telegraph").textContent).toMatch(/\d\.\d\d → \d\.\d\d/);
  first.unmount();

  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={event} />);
  expect(screen.getByTestId("telegraph").textContent).not.toMatch(/\d\.\d\d → \d\.\d\d/);
});

it("always offers the no-order option with its price", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<DossierBody event={event} />);
  const hold = screen.getByRole("button", { name: /no order/i });
  expect(hold).toHaveTextContent(/trust -7%/i);
  expect(hold).toHaveTextContent(/strain \+3/i);
  fireEvent.click(hold);
  expect(resolutionOf(useSandbox.getState().resolutions, "e1")?.kind).toBe("hold");
});

it("disables directives while reviewing a past day", () => {
  useSandbox.getState().advanceDays(5);
  // Re-pin the dossier after advancing: the step replaces the event list.
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={event} />);
  expect(screen.getByRole("button", { name: /issue · stand up emergency beds/i })).toBeDisabled();
});

it("counts the days left in the response window", () => {
  const urgent: EventRecord = { ...event, day: 1, deadlineDays: 2 };
  useSandbox.getState().advanceDays(2);
  useSandbox.setState({ events: [urgent], dossierEvent: "e1", focusedEvent: "e1" });
  render(<EventHero event={urgent} />);
  expect(screen.getByText(/1D LEFT/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /issue · stand up emergency beds/i })).toBeEnabled();
});

it("closes the orders when the response window has passed but keeps the hold", () => {
  const urgent: EventRecord = { ...event, day: 1, deadlineDays: 2 };
  useSandbox.getState().advanceDays(4);
  useSandbox.setState({ events: [urgent], dossierEvent: "e1", focusedEvent: "e1" });
  render(<EventHero event={urgent} />);
  expect(screen.getByText(/WINDOW CLOSED/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /issue · stand up emergency beds/i })).toBeDisabled();
  const hold = screen.getByRole("button", { name: /no order/i });
  expect(hold).toBeEnabled();
  fireEvent.click(hold);
  expect(resolutionOf(useSandbox.getState().resolutions, "e1")?.kind).toBe("hold");
});

it("does not navigate into the future while reviewing a past day", () => {
  useSandbox.getState().advanceDays(10);
  useSandbox.setState({
    level: 2,
    day: 1,
    events: [event, { ...event, id: "e2", day: 5, title: "Later transmission" }],
    dossierEvent: "e1",
    focusedEvent: "e1",
  });
  render(<DossierBody event={event} />);
  expect(screen.getByRole("button", { name: /next event/i })).toBeDisabled();
  expect(screen.queryByText("Later transmission")).not.toBeInTheDocument();
});

it("navigates to the next event and moves the map with it", () => {
  useSandbox.setState({
    level: 2,
    day: 3,
    events: [
      event,
      { ...event, id: "e2", day: 2, level: 1, patch: "US-CA", title: "West coast cases" },
      { ...event, id: "e3", day: 3, level: 0, patch: "WORLD", title: "Global alert" },
    ],
    dossierEvent: "e1",
    focusedEvent: "e1",
  });
  render(<DossierBody event={event} />);
  expect(screen.getByRole("button", { name: /previous event/i })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /next event/i }));
  expect(useSandbox.getState().dossierEvent).toBe("e2");
  expect(useSandbox.getState().selectedPatch).toBe("US-CA");
  expect(useSandbox.getState().level).toBe(1);
});

it("keeps the dossier stack in order", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<DossierBody event={event} />);
  const heading = screen.getByRole("heading", { level: 2 });
  expect(heading).toHaveTextContent(/./);
  expect(heading).toHaveTextContent("ER overwhelmed");
});

it("shows effect, cost and forecast for each action", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<DossierBody event={event} />);
  expect(screen.getByText(/capacity \+120%/i)).toBeInTheDocument();
  // Scoped to the order card (row price plus the selected-order table), so
  // the live beat's copy elsewhere cannot satisfy it.
  expect(
    within(screen.getByTestId("order-card")).getAllByText(/trust \+0\.03/i).length,
  ).toBeGreaterThan(0);
  expect(screen.getByText(/immediate$/i)).toBeInTheDocument();
  expect(screen.getByText(/^measure/i)).toBeInTheDocument();
});

it("requires a hold before issuing a permanent standing order", () => {
  vi.useFakeTimers();
  try {
    const lockdown: EventRecord = { ...event, actions: ["order-lockdown"] };
    useSandbox.setState({ events: [lockdown], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
    render(<EventHero event={lockdown} />);
    const button = document.querySelector<HTMLButtonElement>('[data-hold-id="order-lockdown"]');
    expect(button).not.toBeNull();
    if (!button) return;
    // A click alone never commits an irreversible order.
    fireEvent.click(button);
    expect(useSandbox.getState().config.interventions.some((i) => i.kind === "lockdown")).toBe(
      false,
    );
    fireEvent.pointerDown(button, { button: 0 });
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(useSandbox.getState().config.interventions.some((i) => i.kind === "lockdown")).toBe(
      true,
    );
  } finally {
    vi.useRealTimers();
  }
});

it("puts one full-width order card under the hero readout", () => {
  const full: EventRecord = {
    ...event,
    lore: "Analysts note the first ward closures.",
    archiveId: "BNK-DOC-002",
    stats: [{ label: "Cases", value: "42" }],
  };
  useSandbox.setState({ events: [full], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={full} />);
  const prose = screen.getByText("Beds are full.");
  const card = screen.getByTestId("order-card");
  expect(prose.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText("Cases")).toBeInTheDocument();
  expect(screen.getByText(/first ward closures/)).toBeInTheDocument();
  expect(screen.getAllByTestId("order-card")).toHaveLength(1);
  expect(card.querySelector('[data-order-id="surge-beds"]')).not.toBeNull();
});

it("keeps the whole event page in one reading column", () => {
  const twoParagraphs: EventRecord = {
    ...event,
    body: "Beds are full.\n\nA second paragraph follows.",
  };
  useSandbox.setState({ events: [twoParagraphs], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  render(<EventHero event={twoParagraphs} />);
  const first = screen.getByText("Beds are full.");
  const second = screen.getByText("A second paragraph follows.");
  const card = screen.getByTestId("order-card");
  const measure = first.closest("[data-measure]");
  expect(measure).not.toBeNull();
  expect(second.closest("[data-measure]")).toBe(measure);
  // The order bank is docked below the page, one card, never a second copy.
  expect(card.closest("[data-measure]")).toBeNull();
  expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
  expect(screen.getAllByTestId("order-card")).toHaveLength(1);
});

it("renders event stats as stat lines", () => {
  const withStats: EventRecord = { ...event, stats: [{ label: "Cases", value: "42" }] };
  useSandbox.setState({
    events: [withStats],
    dossierEvent: "e1",
    focusedEvent: "e1",
    day: 1,
  });
  render(<DossierBody event={withStats} />);
  expect(screen.getByText("Cases")).toBeInTheDocument();
  expect(screen.getByText("42")).toBeInTheDocument();
});

it("renders no order card and no order buttons for a world-level event", () => {
  const worldEvent: EventRecord = {
    ...event,
    id: "world-1",
    level: 0,
    patch: undefined,
    actions: ["surge-beds"],
  };
  useSandbox.setState({
    level: 2,
    events: [worldEvent],
    dossierEvent: "world-1",
    focusedEvent: "world-1",
    day: 1,
  });
  render(<DossierBody event={worldEvent} />);
  expect(screen.queryByTestId("order-card")).toBeNull();
  expect(screen.queryByRole("button", { name: /stand up emergency beds/i })).toBeNull();
});

it("shows the read-only note at world level and not at the board levels", () => {
  useSandbox.setState({ events: [event], dossierEvent: "e1", focusedEvent: "e1", day: 1 });
  useSandbox.setState({ level: 0 });
  const world = render(<DossierBody event={event} />);
  expect(screen.getByTestId("read-only-note")).toBeInTheDocument();
  world.unmount();
  for (const level of [1, 2] as const) {
    useSandbox.setState({ level });
    const board = render(<DossierBody event={event} />);
    expect(screen.queryByTestId("read-only-note")).toBeNull();
    board.unmount();
  }
});

it("marks dossier stats once per concept and keeps every label and value", () => {
  const statsEvent: EventRecord = {
    ...event,
    id: "e-stats",
    stats: [
      { label: "Active", value: "1,200" },
      { label: "Active US", value: "800" },
      { label: "Beds", value: "94%" },
      { label: "Deaths", value: "12" },
      { label: "Doses", value: "4,000" },
      { label: "Households", value: "9" },
    ],
  };
  useSandbox.setState({
    events: [statsEvent],
    dossierEvent: "e-stats",
    focusedEvent: "e-stats",
    day: 1,
  });
  const { container } = render(<DossierBody event={statsEvent} showOrders={false} />);
  for (const concept of ["activeCases", "beds", "deaths", "vaccine"]) {
    const glyphs = container.querySelectorAll(`[data-glyph="${concept}"]`);
    expect(glyphs, concept).toHaveLength(1);
    expect(glyphs[0]).toHaveAttribute("aria-hidden", "true");
  }
  for (const text of [
    "Active",
    "Active US",
    "Beds",
    "Deaths",
    "Doses",
    "Households",
    "1,200",
    "800",
    "94%",
    "12",
    "4,000",
    "9",
  ]) {
    expect(screen.getByText(text), text).toBeInTheDocument();
  }
});

it("renders a document event in its own form in the dossier", () => {
  const item: EventRecord = {
    ...event,
    id: "e-doc",
    voice: "human",
    document: "newspaper",
    body: "Feeder fault darkens Grand Concourse\nBy June Park.\nA burned splice left four thousand customers without power, Con Edison said.",
  };
  useSandbox.setState({ events: [item], dossierEvent: "e-doc", focusedEvent: "e-doc", day: 1 });
  const { container } = render(<DossierBody event={item} showOrders={false} />);
  expect(container.querySelector('[data-document="newspaper"]')).not.toBeNull();
  expect(screen.getByText("Feeder fault darkens Grand Concourse")).toBeInTheDocument();
  expect(screen.getByText(/Con Edison said/)).toBeInTheDocument();
});
