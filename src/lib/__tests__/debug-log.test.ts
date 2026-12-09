import { DebugLog } from "@/lib/debug-log";

it("notifies subscribers on new entries and on clear", () => {
  const log = new DebugLog();
  let calls = 0;
  const unsubscribe = log.subscribe(() => {
    calls += 1;
  });

  log.info("test", "one");
  log.clear();
  expect(calls).toBe(2);

  unsubscribe();
  log.info("test", "two");
  expect(calls).toBe(2);
});
