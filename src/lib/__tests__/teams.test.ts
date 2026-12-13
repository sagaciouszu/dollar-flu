import { describe, expect, it } from "vitest";
import { conditionOf } from "@/lib/condition";
import { teamsOf } from "@/lib/teams";
import { unrestOf } from "@/lib/unrest";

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
const calm = unrestOf({ strain: 0, trustGovernment: 0.6, activeShare: 0 });
const riot = unrestOf({ strain: 90, trustGovernment: 0.1, activeShare: 0.02, recentEvents: 4 });

const read = (overrides = {}) =>
  teamsOf({
    hospitalLoad: 0.3,
    unrest: calm,
    cash: "normal",
    archiveCount: 4,
    guardDeployed: false,
    condition: stable,
    ...overrides,
  });

describe("teamsOf", () => {
  it("always returns the four desks with a word, never colour alone", () => {
    const teams = read();
    expect(teams.map((team) => team.callsign)).toEqual(["ORACLE", "MEDIC", "WARDEN", "COURIER"]);
    for (const team of teams) expect(team.word.length).toBeGreaterThan(0);
  });
  it("grades the hospital desk by bed load", () => {
    expect(read({ hospitalLoad: 0.3 }).find((t) => t.id === "medic")?.status).toBe("nominal");
    expect(read({ hospitalLoad: 0.9 }).find((t) => t.id === "medic")?.status).toBe("strained");
    expect(read({ hospitalLoad: 1.2 }).find((t) => t.id === "medic")?.status).toBe("critical");
  });
  it("grades the authority desk by unrest", () => {
    expect(read({ unrest: riot }).find((t) => t.id === "warden")?.status).toBe("critical");
  });
  it("says the guard suppresses the streets, not the cause", () => {
    expect(read({ guardDeployed: true }).find((t) => t.id === "warden")?.note).toMatch(
      /not the cause/i,
    );
  });
  it("grades money and intel", () => {
    expect(read({ cash: "run" }).find((t) => t.id === "courier")?.status).toBe("critical");
    expect(read({ archiveCount: 0 }).find((t) => t.id === "oracle")?.status).toBe("offline");
  });
});
