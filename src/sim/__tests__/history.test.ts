import { snapOf } from "@/sim/__tests__/helpers";
import { History } from "@/sim/history";

it("stores and returns a snapshot by day", () => {
  const history = new History(["A"]);
  history.record(5, snapOf(5, "A", 10));
  expect(history.at(5)?.day).toBe(5);
  expect(history.at(4)).toBeNull();
});

it("keeps memory bounded with a ring", () => {
  const history = new History(["A"], 10);
  for (let day = 0; day < 25; day++) history.record(day, snapOf(day, "A", day));
  expect(history.days.length).toBe(10);
  expect(history.at(0)).toBeNull();
  expect(history.at(24)?.day).toBe(24);
});

it("round-trips compartment values through the columnar store", () => {
  const history = new History(["A"]);
  const snap = snapOf(3, "A", 42);
  snap.patches.get("A")!.h = 7;
  history.record(3, snap);
  const back = history.at(3)!;
  expect(back.patches.get("A")!.i[0]).toBe(42);
  expect(back.patches.get("A")!.h).toBe(7);
  expect(back.patches.get("A")!.s).toBe(1000 - 42);
});
