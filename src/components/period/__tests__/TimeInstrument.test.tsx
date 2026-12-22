import { render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { TimeInstrument } from "@/components/period/TimeInstrument";
import { EMPTY_THREADS, type ScheduledTransmission } from "@/lib/threads";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

const scheduled = (
  over: Partial<ScheduledTransmission> & Pick<ScheduledTransmission, "id" | "dueDay">,
): ScheduledTransmission => ({
  flagId: "masks-mandated",
  title: "Sealed return",
  body: "",
  severity: "info",
  level: 2,
  ...over,
});

beforeEach(() => {
  useSandbox.getState().start(PRESETS.canon);
  useSandbox.setState({ day: 1, threads: EMPTY_THREADS });
});

it("marks the year track only with returns that can still arrive", () => {
  useSandbox.setState({
    threads: {
      ...EMPTY_THREADS,
      scheduled: [
        scheduled({ id: "open", dueDay: 5 }),
        scheduled({ id: "closed", dueDay: 6, requiresFlag: "not-in-force" }),
      ],
    },
  });
  const { container } = render(<TimeInstrument />);
  expect(container.querySelectorAll("i")).toHaveLength(1);
});
