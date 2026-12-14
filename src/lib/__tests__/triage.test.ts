import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";
import { categoryOf, DEFAULT_INTERRUPT_BUDGET, shouldAutoPause, tierOf } from "@/lib/triage";

const stable = conditionOf({
  hospitalLoad: 0.3,
  trustGovernment: 0.6,
  trustPublicHealth: 0.6,
  strain: 0,
  cash: "normal",
  deaths: 0,
  deathsYesterday: 0,
  loadYesterday: 0.3,
});
const event = {
  id: "e",
  day: 1,
  level: 2 as const,
  title: "T",
  body: "B",
  severity: "warning" as const,
};

describe("categoryOf", () => {
  it("treats an event with actions as a decision", () => {
    expect(categoryOf({ ...event, actions: ["mask-up"] })).toBe("decision");
  });
  it("routes danger capacity events to capacity", () => {
    expect(categoryOf({ ...event, severity: "danger", topic: "Hospital Capacity" })).toBe(
      "capacity",
    );
  });
  it("routes trust topics to trust", () => {
    expect(categoryOf({ ...event, topic: "Protests" })).toBe("trust");
    expect(categoryOf({ ...event, topic: "Court challenge" })).toBe("trust");
  });
  it("routes money topics to money", () => {
    expect(categoryOf({ ...event, topic: "Bank run" })).toBe("money");
  });
  it("routes travel topics to travel", () => {
    expect(categoryOf({ ...event, topic: "Border closure" })).toBe("travel");
  });
  it("files archive-linked and info events as lore", () => {
    expect(categoryOf({ ...event, archiveId: "BNK-DOC-002" })).toBe("lore");
    expect(categoryOf({ ...event, severity: "info" })).toBe("lore");
  });
  it("defaults to capacity", () => {
    expect(categoryOf(event)).toBe("capacity");
  });
});

describe("tierOf", () => {
  it("interrupts for a decision", () => {
    expect(tierOf({ ...event, actions: ["mask-up"] }, stable, DEFAULT_INTERRUPT_BUDGET)).toBe(
      "interrupt",
    );
  });
  it("queues a warning without actions", () => {
    expect(tierOf(event, stable, DEFAULT_INTERRUPT_BUDGET)).toBe("queue");
  });
  it("interrupts collapse even when the budget says no", () => {
    const collapsed = conditionOf({
      hospitalLoad: 2,
      trustGovernment: 0.6,
      trustPublicHealth: 0.6,
      strain: 0,
      cash: "normal",
      deaths: 0,
      deathsYesterday: 0,
      loadYesterday: 1,
    });
    expect(tierOf(event, collapsed, { ...DEFAULT_INTERRUPT_BUDGET, collapse: false })).toBe(
      "interrupt",
    );
  });
  it("interrupts on an imminent collapse too", () => {
    const imminent = conditionOf({
      hospitalLoad: 0.9,
      trustGovernment: 0.6,
      trustPublicHealth: 0.6,
      strain: 0,
      cash: "normal",
      deaths: 0,
      deathsYesterday: 0,
      loadYesterday: 0.85,
    });
    expect(imminent.id).toBe("imminent");
    expect(tierOf(event, imminent, DEFAULT_INTERRUPT_BUDGET)).toBe("interrupt");
  });
  it("respects a disabled category", () => {
    expect(
      tierOf({ ...event, actions: ["mask-up"] }, stable, {
        ...DEFAULT_INTERRUPT_BUDGET,
        decision: false,
      }),
    ).toBe("queue");
  });
  it("interrupts a queued category once the player opts in", () => {
    expect(tierOf({ ...event, topic: "Bank run" }, stable, DEFAULT_INTERRUPT_BUDGET)).toBe("queue");
    expect(
      tierOf({ ...event, topic: "Bank run" }, stable, {
        ...DEFAULT_INTERRUPT_BUDGET,
        money: true,
      }),
    ).toBe("interrupt");
  });
  it("logs info and success events", () => {
    expect(tierOf({ ...event, severity: "info" }, stable, DEFAULT_INTERRUPT_BUDGET)).toBe("log");
    expect(tierOf({ ...event, severity: "success" }, stable, DEFAULT_INTERRUPT_BUDGET)).toBe("log");
  });
});

describe("shouldAutoPause", () => {
  it("stops autoplay only for interrupt-tier arrivals", () => {
    expect(
      shouldAutoPause([{ ...event, actions: ["mask-up"] }], stable, DEFAULT_INTERRUPT_BUDGET),
    ).toBe(true);
    expect(shouldAutoPause([event], stable, DEFAULT_INTERRUPT_BUDGET)).toBe(false);
  });
  it("is false for no arrivals", () => {
    expect(shouldAutoPause([], stable, DEFAULT_INTERRUPT_BUDGET)).toBe(false);
  });
});
