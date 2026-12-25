import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { EventHero } from "@/components/dashboard/EventDossier";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { type SandboxState, useSandbox } from "@/store/sandbox";

const nowEvent = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "now",
  day: 3,
  level: 2,
  patch: "US-NY-NYC-MN",
  title: "Traceback points at contaminated currency",
  body: "The notes moved through three wards before anyone counted them.",
  lore: "A teller kept one tray aside.",
  severity: "warning",
  actions: ["surge-beds", "close-schools"],
  ...over,
});

const oldEvent = (id: string, day: number, title: string): EventRecord => ({
  id,
  day,
  level: 2,
  title,
  body: "",
  severity: "info",
});

const reset = (over: Partial<SandboxState> = {}) => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [],
    resolutions: [],
    threads: EMPTY_THREADS,
    dossierEvent: null,
    focusedEvent: null,
    day: 0,
    playing: false,
    runEnd: null,
    verdictOpen: false,
    ...over,
  });
};

beforeEach(() => reset());

it("brackets the open file as NOW and compresses the past to one-line records", () => {
  const now = nowEvent();
  reset({
    events: [oldEvent("old-1", 1, "Index cluster"), oldEvent("old-2", 2, "Traceback window"), now],
    resolutions: [
      {
        kind: "order",
        key: "order-1",
        directiveId: "surge-beds",
        day: 1,
        level: 2,
        label: "Surge the wards",
        eventId: "old-1",
        trustTarget: "government",
      },
    ],
    threads: {
      ...EMPTY_THREADS,
      flags: [
        {
          id: "ward",
          label: "Ward relief ordered",
          day: 1,
          expiresDay: null,
          sourceEventId: "old-1",
        },
        {
          id: "mask",
          label: "Mask mandate",
          day: 1,
          expiresDay: 9,
          sourceEventId: "old-1",
        },
      ],
      returns: [
        {
          id: "echo-a",
          day: 2,
          title: "The ward writes back",
          flagId: "ward",
          promiseId: "echo-a",
          door: { flagId: "mask", state: "held" },
        },
        {
          id: "echo-old",
          day: 1,
          title: "An older return",
          flagId: "ward",
        },
      ],
      promises: [
        {
          id: "echo-a",
          flagId: "ward",
          title: "Ward relief",
          owner: "Mount Sinai",
          openedDay: 2,
          deadlineDay: 6,
          renegotiations: 0,
        },
      ],
      closures: [
        {
          id: "queens",
          title: "Queens surge",
          flagId: "ward",
          day: 1,
          cause: "Ward relief ordered",
        },
      ],
    },
    dossierEvent: "now",
    focusedEvent: "now",
    day: 3,
  });

  render(<EventHero event={now} />);

  const bracket = screen.getByTestId("now-bracket");
  expect(bracket).toHaveTextContent(/NOW/);
  expect(bracket).toHaveTextContent(/D3/);

  const record = screen.getByTestId("file-record");
  for (const line of record.querySelectorAll("li")) {
    expect(line.querySelectorAll("[data-figure]")).toHaveLength(1);
  }

  const echoes = screen.getAllByTestId("record-echo");
  expect(echoes).toHaveLength(1);
  expect(echoes[0].getAttribute("data-echo")).toMatch(/echo-a/);
  expect(within(record).getAllByTestId("echo-slips")).toHaveLength(1);
});

it("names the promise, door and record on a returned echo and strikes what it precluded", () => {
  const now = nowEvent();
  reset({
    events: [oldEvent("old-1", 1, "Index cluster"), now],
    threads: {
      ...EMPTY_THREADS,
      flags: [
        {
          id: "ward",
          label: "Ward relief ordered",
          day: 1,
          expiresDay: null,
          sourceEventId: "old-1",
        },
        { id: "mask", label: "Mask mandate", day: 1, expiresDay: 9, sourceEventId: "old-1" },
      ],
      returns: [
        {
          id: "echo-a",
          day: 2,
          title: "The ward writes back",
          flagId: "ward",
          promiseId: "echo-a",
          door: { flagId: "mask", state: "held" },
        },
      ],
      promises: [
        {
          id: "echo-a",
          flagId: "ward",
          title: "Ward relief",
          owner: "Mount Sinai",
          openedDay: 2,
          deadlineDay: 6,
          renegotiations: 0,
        },
      ],
      closures: [
        {
          id: "queens",
          title: "Queens surge",
          flagId: "ward",
          day: 1,
          cause: "Ward relief ordered",
        },
      ],
    },
    dossierEvent: "now",
    focusedEvent: "now",
    day: 3,
  });

  render(<EventHero event={now} />);

  const slips = screen.getByTestId("echo-slips");
  expect(within(slips).getByText(/Ward relief · open · due D6/)).toBeInTheDocument();
  expect(within(slips).getByText(/Mask mandate · held/)).toBeInTheDocument();
  expect(within(slips).getByText(/Ward relief ordered · permanent/)).toBeInTheDocument();
  const struck = slips.querySelector('[data-slip="PRECLUDED"]');
  expect(struck).toHaveAttribute("data-struck", "true");
  // A return that never arrived keeps its title sealed, even struck.
  expect(struck).not.toHaveTextContent(/Queens surge/);
  expect(struck).toHaveTextContent(/never arrived/);
  expect(screen.getByTestId("file-record").textContent).not.toContain("Queens surge");
});

it("offers the deliberate no-order as the last option, not a footnote", async () => {
  const now = nowEvent();
  reset({ events: [now], dossierEvent: "now", focusedEvent: "now", day: 3 });
  render(<EventHero event={now} />);
  const hold = document.querySelector("[data-hold-row]");
  expect(hold).not.toBeNull();
  expect(hold?.tagName).toBe("BUTTON");
  expect(hold?.closest("fieldset[aria-label='Orders']")).not.toBeNull();
  const options = document.querySelectorAll("fieldset[aria-label='Orders'] > button");
  expect(options[options.length - 1]).toBe(hold);
  expect(hold?.textContent).toMatch(/no order/i);
  fireEvent.click(hold as HTMLElement);
  expect(
    useSandbox
      .getState()
      .resolutions.some((entry) => entry.kind === "hold" && entry.eventId === "now"),
  ).toBe(true);
});

it("prices every order once and keeps one telegraph for the selected order", () => {
  const now = nowEvent();
  reset({
    events: [now],
    dossierEvent: "now",
    focusedEvent: "now",
    day: 3,
    selectedOrder: "surge-beds",
  });
  const { container } = render(<EventHero event={now} />);

  const rows = document.querySelectorAll("[data-order-id]");
  expect(rows).toHaveLength(2);
  for (const row of rows) expect(row.querySelector("[data-price]")).not.toBeNull();

  expect(screen.getAllByTestId("telegraph")).toHaveLength(1);
  // A capacity order buys no Rt move: the telegraph carries no Rt arrow.
  expect(screen.getByTestId("telegraph").textContent).not.toMatch(/\d\.\d\d → \d\.\d\d/);

  fireEvent.click(rows[1]);
  expect(useSandbox.getState().selectedOrder).toBe("close-schools");
  expect(screen.getAllByTestId("telegraph")).toHaveLength(1);
  // The one before -> after line lives in the telegraph, not twice.
  expect(screen.getByTestId("telegraph").textContent).toMatch(/\d\.\d\d → \d\.\d\d/);
  expect(container.textContent?.match(/\d\.\d\d → \d\.\d\d/g)).toHaveLength(1);
});

it("follows the selected order with a press or hold issue bar inside the file", () => {
  const now = nowEvent();
  reset({ events: [now], dossierEvent: "now", focusedEvent: "now", day: 3 });
  const first = render(<EventHero event={now} />);
  const bar = screen.getByTestId("issue-bar");
  expect(bar).toHaveAttribute("data-mode", "press");
  expect(
    within(bar).getByRole("button", { name: /issue · stand up emergency beds/i }),
  ).toBeEnabled();
  expect(bar.className).toContain("sticky");
  expect(bar.className).not.toContain("fixed");
  expect(screen.getByTestId("event-hero")).toContainElement(bar);
  first.unmount();

  const lockdown = nowEvent({
    id: "now-lock",
    actions: ["order-lockdown"],
    title: "Lock the city",
  });
  reset({
    events: [lockdown],
    dossierEvent: "now-lock",
    focusedEvent: "now-lock",
    day: 3,
    selectedOrder: "order-lockdown",
  });
  render(<EventHero event={lockdown} />);
  const holdBar = screen.getByTestId("issue-bar");
  expect(holdBar).toHaveAttribute("data-mode", "hold");
  expect(document.querySelector('[data-hold-id="order-lockdown"]')).not.toBeNull();
  expect(within(holdBar).getByText(/hold to issue · order the hard lockdown/i)).toBeInTheDocument();
});

it("disables an extraction the Dark Zone cannot pay for", () => {
  const extract = nowEvent({
    id: "extract",
    actions: ["pull-people-out"],
    title: "The gate list",
    body: "A list of names waits at the gate.",
  });
  reset({
    events: [extract],
    dossierEvent: "extract",
    focusedEvent: "extract",
    day: 0,
    held: true,
  });
  // Declare the cordon: the zone stands with nothing in its stores, and the
  // issue path would refuse the extraction, so the bar must say so first.
  useSandbox.getState().issueDirective("declare-dark-zone", { eventId: "zone", level: 2 });
  render(<EventHero event={extract} />);
  const bar = screen.getByTestId("issue-bar");
  expect(within(bar).getByRole("button", { name: /issue · pull people out/i })).toBeDisabled();
  expect(bar.textContent).toMatch(/extraction needs 3 supplies/i);
});

it("names the horizon at the end of the record", () => {
  const now = nowEvent();
  reset({ events: [now], dossierEvent: "now", focusedEvent: "now", day: 3, runEnd: "horizon" });
  render(<EventHero event={now} />);
  const ending = screen.getByTestId("ending-beat");
  expect(ending).toHaveTextContent(/Horizon D365 named/i);
  expect(ending).toHaveTextContent(/RUN ENDED · HORIZON/i);
  // Rewind is the bar's control, not a second one on the record.
  expect(within(ending).queryByRole("button")).toBeNull();
});
it("puts the order slate directly under the file body and the issue bar at the foot of it", () => {
  const now = nowEvent();
  reset({ events: [now], dossierEvent: "now", focusedEvent: "now", day: 3 });
  render(<EventHero event={now} />);

  const body = screen.getByText(/notes moved through three wards/i);
  const orders = screen.getByTestId("orders-block");
  const card = screen.getByTestId("order-card");
  const bar = screen.getByTestId("issue-bar");

  expect(body.compareDocumentPosition(orders) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(orders).toContainElement(card);
  // The issue bar follows the dock and pins to the desk foot below the console.
  expect(orders.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(bar.className).toContain("sticky");
  expect(bar.className).toContain("bottom-0");
});
it("keeps the record a record: no second advance control in its empty state", () => {
  const now = nowEvent();
  reset({ events: [now], dossierEvent: "now", focusedEvent: "now", day: 3 });
  render(<EventHero event={now} />);
  const record = screen.getByTestId("file-record");
  expect(within(record).queryByRole("button", { name: /advance day/i })).toBeNull();
});
it("pulses the NOW bracket once on arrival and keeps it still under reduced motion", () => {
  const now = nowEvent();
  reset({
    events: [now],
    dossierEvent: "now",
    focusedEvent: "now",
    lastArrivalKey: "now",
    day: 3,
  });
  const first = render(<EventHero event={now} />);
  expect(screen.getByTestId("now-bracket").querySelector("[data-arriving]")?.className).toContain(
    "kit-anim-flicker",
  );
  first.unmount();

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  render(<EventHero event={now} />);
  expect(
    screen.getByTestId("now-bracket").querySelector("[data-arriving]")?.className ?? "",
  ).not.toContain("kit-anim-flicker");
  Reflect.deleteProperty(window, "matchMedia");
});

it("returns from a past file to the live file with the NOW action", () => {
  const live = nowEvent({ id: "live", day: 4, title: "Live at the desk" });
  const old = oldEvent("old-1", 1, "Index cluster");
  reset({ events: [old, live], dossierEvent: "old-1", focusedEvent: "old-1", day: 4 });
  render(<EventHero event={old} />);
  const bracket = screen.getByTestId("now-bracket");
  expect(bracket).toHaveTextContent(/PAST/);
  fireEvent.click(within(bracket).getByRole("button", { name: /return to the live file/i }));
  expect(useSandbox.getState().dossierEvent).toBe("live");
  expect(screen.getByTestId("now-bracket")).toHaveTextContent(/NOW/);
});

it("marks the live entry in the file record and makes every line a link", () => {
  const live = nowEvent({ id: "live", day: 4, title: "Live at the desk" });
  const old = oldEvent("old-1", 1, "Index cluster");
  reset({ events: [old, live], dossierEvent: "old-1", focusedEvent: "old-1", day: 4 });
  render(<EventHero event={old} />);
  const record = screen.getByTestId("file-record");
  const lines = within(record).getAllByTestId("record-line");
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) expect(line.tagName).toBe("BUTTON");
  expect(within(record).getByText("NOW")).toBeInTheDocument();
  expect(within(record).getByRole("button", { name: /return to live/i })).toBeInTheDocument();
});

it("prices a standing order's strain over its first 30 days, not just at the stamp", () => {
  // deploy-guard (JTF): severity R1/E1/L1/C0.2 -> strain/day = 0.2 * 2 * 1.2 = 0.48,
  // less the 0.25 daily decay = 0.23 net; the immediate delta is 3, so
  // 3 + 30 * 0.23 = 9.9 -> "30D ≈ 10".
  const guard = nowEvent({ id: "guard-check", actions: ["deploy-guard"] });
  reset({ events: [guard], dossierEvent: "guard-check", focusedEvent: "guard-check", day: 3 });
  render(<EventHero event={guard} />);
  const telegraph = screen.getByTestId("telegraph");
  expect(telegraph.textContent).toContain("30D ≈ 10");
});
