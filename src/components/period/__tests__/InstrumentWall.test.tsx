import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { InstrumentWall } from "@/components/period/InstrumentWall";
import { emptyEpi } from "@/sim/aggregate";
import { PRESETS } from "@/sim/presets";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => useSandbox.getState().start(PRESETS.canon));

it("prints counts as whole people, never fractions", () => {
  // The engine carries fractional active cases (people x probability). Every
  // other surface rounds to whole people; the instrument must not be the one
  // place that prints 20.82 of a person.
  const engine = useSandbox.getState().engine;
  useSandbox.setState({
    engine: Object.assign(Object.create(Object.getPrototypeOf(engine)), engine, {
      aggregate: () => ({ ...emptyEpi(), i: [20.82, 0, 0] }),
    }),
  });
  render(<InstrumentWall />);
  const active = screen.getByText("Active").closest(".q-inst");
  expect(active?.textContent).toBe("Active21");
});
