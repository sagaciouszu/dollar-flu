import { expect, it } from "vitest";
import { formatCompact } from "@/lib/series";
import { compact } from "@/sim/format";

it("has one compact formatter, shared by the sim and the terminal", () => {
  // The same function, not two that happen to agree: a re-dedupe fails here.
  expect(formatCompact).toBe(compact);
});

it("truncates, never overstates", () => {
  expect(formatCompact(3_499_999)).toBe("3.4M");
  expect(formatCompact(999)).toBe("999");
  expect(formatCompact(2_500_000_000)).toBe("2.5B");
});
