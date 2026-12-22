import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { PromiseLedger } from "@/components/period/PromiseLedger";
import { EMPTY_THREADS } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import type { EventRecord } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const decision: EventRecord = {
  id: "now",
  day: 3,
  level: 2,
  title: "Traceback points at contaminated currency",
  body: "",
  severity: "warning",
  actions: ["isolate-cases", "mask-up"],
};

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({
    events: [decision],
    dossierEvent: "now",
    selectedOrder: null,
    threads: EMPTY_THREADS,
    day: 3,
    resolutions: [],
  });
});

it("keeps hypothetical promises out of the owed list until an order is selected", () => {
  const { container } = render(<PromiseLedger />);
  expect(screen.getByRole("heading", { name: /what the desk owes/i })).toBeInTheDocument();
  // Nothing is selected, so nothing is previewed - not even the first option.
  expect(container.querySelector('[data-state="would"]')).toBeNull();
  expect(container.querySelector('[data-state="risk"]')).toBeNull();
  expect(screen.queryByTestId("promise-preview")).toBeNull();
});

it("previews the selected order's follow-ups, never the first option's", () => {
  useSandbox.setState({ selectedOrder: "mask-up" });
  render(<PromiseLedger />);
  const preview = screen.getByTestId("promise-preview");
  expect(within(preview).getByText(/mask adherence check/i)).toBeInTheDocument();
  // The other order is never previewed, in any state: its consequences are
  // not the player's until they choose it.
  expect(within(preview).queryByText(/isolation is outrunning/i)).toBeNull();
  expect(document.querySelector('[data-state="risk"]')).toBeNull();
});

it("prints no title and no future day for a precluded return", () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "closed-return",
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
  const { container } = render(<PromiseLedger />);
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
  expect(container.textContent).not.toMatch(/D009/);
  expect(screen.getByText("Return precluded")).toBeInTheDocument();
});

it("warns that signing precludes a return without naming it", () => {
  useSandbox.setState({
    selectedOrder: "mask-up",
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        {
          id: "gated-return",
          dueDay: 21,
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
  render(<PromiseLedger />);
  const warning = screen.getByTestId("sign-precludes");
  expect(warning).toHaveTextContent("1 SCHEDULED RETURN PRECLUDED ON SIGN");
  expect(warning.textContent).not.toMatch(/D021/);
  expect(screen.queryByText(/LEAK CANARY RETURN/)).toBeNull();
});
