import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { BoroughPlate } from "@/components/period/BoroughPlate";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const record = (id: string, patch?: EventRecord["patch"]): EventRecord => ({
  id,
  day: 2,
  level: 2,
  title: `T ${id}`,
  body: "",
  severity: "info",
  patch,
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
});

it("marks the boroughs that carry filed events", () => {
  const { getByLabelText, rerender } = render(
    <BoroughPlate pinCounts={new Map([["US-NY-NYC-MN", 2]])} />,
  );
  expect(getByLabelText("Manhattan, 2 pins")).toBeInTheDocument();
  rerender(<BoroughPlate />);
  expect(document.querySelectorAll(".q-pin-dot").length).toBe(0);
});

it("opens the newest event from the pin, by pointer and by Enter", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  const { getByRole } = render(<BoroughPlate pinKeys={new Map([["US-NY-NYC-MN", "triage"]])} />);
  const pin = getByRole("button", { name: /Manhattan, 1 pin, opens T triage/ });
  await userEvent.click(pin);
  expect(useSandbox.getState().dossierEvent).toBe("triage");
  // Opening the file takes the map to its patch - the pin is a file target,
  // not a patch selector.
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");

  useSandbox.setState({ dossierEvent: null });
  pin.focus();
  await userEvent.keyboard("{Enter}");
  expect(useSandbox.getState().dossierEvent).toBe("triage");
});

it("selects the patch from the borough path even when a pin sits on it", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-MN")],
    dossierEvent: null,
    selectedPatch: "US-NY-NYC-BK",
  });
  const { getByRole } = render(<BoroughPlate pinKeys={new Map([["US-NY-NYC-MN", "triage"]])} />);
  await userEvent.click(getByRole("button", { name: /Manhattan patch/ }));
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
  expect(useSandbox.getState().dossierEvent).toBeNull();
});

it("names every mark on the plate in the legend, and no more", async () => {
  useSandbox.setState({
    events: [record("triage", "US-NY-NYC-BK")],
    selectedPatch: "US-NY-NYC-MN",
    dossierEvent: null,
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "return-1",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "LEAK CANARY RETURN",
          body: "",
          severity: "info",
          level: 2,
          patch: "US-NY-NYC-BK",
        },
      ],
    },
  });
  useSandbox.getState().issueDirective("declare-dark-zone", { eventId: "evt-zone", level: 2 });
  // Add a dispatch token so the token legend row renders
  useSandbox.getState().engine.setDispatchTokens([{
    id: "financialRelief-MN-1-1",
    kind: "financialRelief",
    boro: "MN",
    placedDay: 1,
    x: 0,
    y: 0,
  }]);
  const { container, getByRole } = render(
    <BoroughPlate
      pinCounts={new Map([["US-NY-NYC-BK", 1]])}
      pinKeys={new Map([["US-NY-NYC-BK", "triage"]])}
    />,
  );
  const legend = getByRole("button", { name: /LEGEND/ });
  expect(legend).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(legend);
  expect(legend).toHaveAttribute("aria-expanded", "true");
  const rows = [...container.querySelectorAll(".q-map-legend .q-legend-row")].map((row) =>
    row.getAttribute("data-mark"),
  );
  expect(rows).toEqual(["borough", "selected", "pin", "promise", "token", "zone", "ramp"]);
  // Activate the promises layer so the promise mark is visible
  await userEvent.click(getByRole("button", { name: "PROMISES" }));
  for (const mark of rows) {
    const selector =
      mark === "selected"
        ? '[data-selected="true"]'
        : mark === "ramp"
          ? "[data-load]"
          : `[data-mark="${mark}"]`;
    expect(container.querySelector(`.q-map-svg ${selector}`)).not.toBeNull();
  }
  useSandbox.setState({ threads: EMPTY_THREADS });
});

it("selects the patch of a borough without a pin", async () => {
  useSandbox.setState({ dossierEvent: null, selectedPatch: "US-NY-NYC-BK" });
  const { getByRole } = render(<BoroughPlate />);
  await userEvent.click(getByRole("button", { name: /Manhattan patch/ }));
  expect(useSandbox.getState().selectedPatch).toBe("US-NY-NYC-MN");
  expect(useSandbox.getState().dossierEvent).toBeNull();
});

it("draws the Dark Zone cordon only while it is declared", () => {
  const { container, rerender } = render(<BoroughPlate />);
  expect(container.querySelector('.q-map-svg [data-mark="zone"]')).toBeNull();
  useSandbox.getState().issueDirective("declare-dark-zone", { eventId: "evt-zone", level: 2 });
  rerender(<BoroughPlate />);
  expect(container.querySelector('.q-map-svg [data-mark="zone"]')).not.toBeNull();
});

it("switches the lens: active share varies by borough, worst is bolded", async () => {
  const { getByRole, container } = render(<BoroughPlate />);
  // The worst borough is named by the bolded readout code, never a dot:
  // no floating circle marks the plate in any lens.
  expect(container.querySelector(".q-dot")).toBeNull();
  expect(container.querySelector(".q-boros b")).not.toBeNull();
  await userEvent.click(getByRole("button", { name: "ACTIVE SHARE" }));
  expect(getByRole("button", { name: "ACTIVE SHARE" })).toHaveAttribute("aria-pressed", "true");
  expect(container.querySelector(".q-boros")?.textContent).toContain(
    "ACTIVE SHARE · NEW YORK CITY",
  );
  expect(container.querySelector(".q-boros")?.textContent).toMatch(/%/);
  expect(container.querySelector(".q-boros b")).not.toBeNull();
});

it("counts the open decision files in the orders lens", async () => {
  useSandbox.setState({
    events: [
      { ...record("order", "US-NY-NYC-MN"), actions: ["surge-beds"] },
      record("read", "US-NY-NYC-BK"),
    ],
    resolutions: [],
  });
  const { getByRole, container } = render(<BoroughPlate />);
  await userEvent.click(getByRole("button", { name: "ORDERS" }));
  expect(container.querySelector(".q-boros")?.textContent).toContain("MN 1");
  expect(container.querySelector(".q-boros")?.textContent).toContain("BK 0");
});

it("switches the mark layers on and off", async () => {
  const { getByRole, queryByLabelText } = render(
    <BoroughPlate pinCounts={new Map([["US-NY-NYC-MN", 2]])} />,
  );
  expect(queryByLabelText("Manhattan, 2 pins")).not.toBeNull();
  await userEvent.click(getByRole("button", { name: "FILED PINS" }));
  expect(queryByLabelText("Manhattan, 2 pins")).toBeNull();
  await userEvent.click(getByRole("button", { name: "FILED PINS" }));
  expect(queryByLabelText("Manhattan, 2 pins")).not.toBeNull();
});

it("draws the Dark Zone's books once the cordon stands, and only on its layer", async () => {
  const first = render(<BoroughPlate />);
  expect(first.container.querySelector(".q-zone-books")).toBeNull();
  first.unmount();
  useSandbox.getState().issueDirective("declare-dark-zone", { eventId: "evt-zone", level: 2 });
  const second = render(<BoroughPlate />);
  const books = second.container.querySelector(".q-zone-books");
  expect(books).not.toBeNull();
  expect(books?.textContent).toContain("GATE");
  expect(books?.textContent).toContain("SUPPLIES");
  await userEvent.click(second.getByRole("button", { name: "DARK ZONE" }));
  expect(second.container.querySelector(".q-zone-books")).toBeNull();
});

it("draws promised returns only when the promises layer is on", async () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "return-1",
          dueDay: 9,
          flagId: "masks-mandated",
          title: "LEAK CANARY RETURN",
          body: "",
          severity: "info",
          level: 2,
          patch: "US-NY-NYC-BK",
        },
      ],
    },
  });
  const { getByRole, queryByLabelText } = render(<BoroughPlate />);
  expect(queryByLabelText("Brooklyn, 1 promise")).toBeNull();
  await userEvent.click(getByRole("button", { name: "PROMISES" }));
  expect(queryByLabelText("Brooklyn, 1 promise")).not.toBeNull();
  useSandbox.setState({ threads: EMPTY_THREADS });
});
