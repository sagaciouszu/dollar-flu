import { describe, expect, it } from "vitest";
import { GOAL_BRIEFS, goalsLine, gradeOf, objectivesMet, runGoals } from "@/lib/goals";

const goal = (goals: ReturnType<typeof runGoals>, id: "safety" | "spread") =>
  goals.find((entry) => entry.id === id);

describe("gradeOf", () => {
  it("bands at 70 and 40", () => {
    expect(gradeOf(100)).toBe("HELD");
    expect(gradeOf(70)).toBe("HELD");
    expect(gradeOf(69)).toBe("PRESSED");
    expect(gradeOf(40)).toBe("PRESSED");
    expect(gradeOf(39)).toBe("FAILING");
    expect(gradeOf(0)).toBe("FAILING");
  });
});

describe("runGoals", () => {
  it("holds both goals in a quiet, contained world", () => {
    const goals = runGoals({ hospitalLoad: 0, unrest: 0, rt: 0.6, activeShare: 0 });
    expect(goal(goals, "safety")).toMatchObject({ grade: "HELD", score: 100, status: "nominal" });
    expect(goal(goals, "spread")).toMatchObject({ grade: "HELD", score: 100, status: "nominal" });
  });

  it("fails public safety when the wards are overwhelmed and the street is out", () => {
    const goals = runGoals({ hospitalLoad: 1.6, unrest: 1, rt: 1, activeShare: 0.005 });
    expect(goal(goals, "safety")?.grade).toBe("FAILING");
    expect(goal(goals, "safety")?.status).toBe("critical");
  });

  it("fails the spread goal when Rt and the active share are both high", () => {
    const goals = runGoals({ hospitalLoad: 0.2, unrest: 0.2, rt: 2.8, activeShare: 0.03 });
    expect(goal(goals, "spread")?.grade).toBe("FAILING");
  });

  it("does not punish Rt when there are no cases to spread", () => {
    const noCases = runGoals({ hospitalLoad: 0, unrest: 0, rt: 3, activeShare: 0 });
    const cases = runGoals({ hospitalLoad: 0, unrest: 0, rt: 3, activeShare: 0.03 });
    expect(goal(noCases, "spread")?.score).toBe(100);
    expect(goal(cases, "spread")?.score).toBeLessThan(goal(noCases, "spread")?.score ?? 0);
  });

  it("degrades monotonically as the numbers worsen", () => {
    const base = { hospitalLoad: 0, unrest: 0, rt: 1, activeShare: 0.001 };
    const worse = { hospitalLoad: 1, unrest: 0.5, rt: 2, activeShare: 0.01 };
    expect(goal(runGoals(worse), "safety")?.score).toBeLessThan(
      goal(runGoals(base), "safety")?.score ?? 0,
    );
    expect(goal(runGoals(worse), "spread")?.score).toBeLessThan(
      goal(runGoals(base), "spread")?.score ?? 0,
    );
  });

  it("writes both goals on one line for the verdict", () => {
    const line = goalsLine(runGoals({ hospitalLoad: 0, unrest: 0, rt: 0.5, activeShare: 0 }));
    expect(line).toBe("PUBLIC SAFETY HELD · STOP THE SPREAD HELD");
  });
});

describe("objectivesMet", () => {
  it("counts only the held objectives", () => {
    expect(objectivesMet(runGoals({ hospitalLoad: 0, unrest: 0, rt: 0.6, activeShare: 0 }))).toBe(
      2,
    );
    expect(
      objectivesMet(runGoals({ hospitalLoad: 1.4, unrest: 1, rt: 4, activeShare: 0.05 })),
    ).toBe(0);
  });

  it("briefs exactly the objectives the verdict grades", () => {
    const goals = runGoals({ hospitalLoad: 0, unrest: 0, rt: 0.6, activeShare: 0 });
    expect(GOAL_BRIEFS.map((brief) => brief.id).sort()).toEqual(
      goals.map((goal) => goal.id).sort(),
    );
    for (const brief of GOAL_BRIEFS)
      expect(goals.find((goal) => goal.id === brief.id)?.label.toLowerCase()).toBe(
        brief.label.toLowerCase(),
      );
  });
});
