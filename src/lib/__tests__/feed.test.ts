import { filterFeed, mergeFeed } from "@/lib/feed";

it("merges events and directives newest first", () => {
  const merged = mergeFeed(
    [{ id: "a", day: 2, level: 0, title: "A", body: "", severity: "info" }],
    [{ key: "d", directiveId: "mask-up", day: 3, level: 0, label: "Masks", eventId: "a" }],
  );
  expect(merged.map((entry) => entry.key)).toEqual(["d", "a"]);
});

it("gives each firing of a repeating event a distinct feed key", () => {
  const merged = mergeFeed(
    [
      {
        id: "bank-run",
        day: 10,
        level: 2,
        title: "Bank run",
        body: "",
        severity: "danger",
        repeatKey: "bank-run:1",
      },
      {
        id: "bank-run",
        day: 20,
        level: 2,
        title: "Bank run",
        body: "",
        severity: "danger",
        repeatKey: "bank-run:2",
      },
      { id: "one-off", day: 5, level: 2, title: "One off", body: "", severity: "info" },
    ],
    [],
  );
  expect(merged.map((entry) => entry.key)).toEqual(["bank-run:2", "bank-run:1", "one-off"]);
  expect(new Set(merged.map((entry) => entry.key)).size).toBe(merged.length);
});

it("filters by severity, level and topic", () => {
  const entries = mergeFeed(
    [
      { id: "a", day: 1, level: 0, title: "A", body: "", severity: "danger", topic: "collapse" },
      { id: "b", day: 2, level: 2, title: "B", body: "", severity: "info" },
    ],
    [],
  );
  expect(filterFeed(entries, { severity: "alerts", level: "all", topic: "all" })).toHaveLength(1);
  expect(filterFeed(entries, { severity: "all", level: 2, topic: "all" })[0]?.key).toBe("b");
  expect(filterFeed(entries, { severity: "all", level: "all", topic: "collapse" })[0]?.key).toBe(
    "a",
  );
});
