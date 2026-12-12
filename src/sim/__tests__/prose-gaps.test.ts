import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { emptyEpi } from "@/sim/aggregate";
import { DEFAULT_EVENTS, type EventContext, type EventMemory, evaluateEvents } from "@/sim/events";
import { archiveById } from "@/sim/model/archive";
import { buildPatchTree } from "@/sim/tree";
import type { Intervention, PatchEpi } from "@/sim/types";

const NEW_EVENT_IDS = [
  "civil-order-watch",
  "unrest-unanswered",
  "riot-band",
  "pacification-holds",
  "checkpoint-incident",
  "retrial-unclaimed",
] as const;

const NEW_ARCHIVE_IDS = ["GP-03-06", "GP-06-07", "GP-06-08", "GP-05-10"] as const;

const byId = new Map(DEFAULT_EVENTS.map((event) => [event.id, event]));

const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);
const GUARD: Intervention = { kind: "guardDeployment", startDay: 1, strength: 1 };

const epi = (active: number): PatchEpi => ({ ...emptyEpi(), i: [active, 0, 0], d: 0 });

const context = (input: {
  day?: number;
  strain?: number;
  trust?: number;
  active?: number;
  entries?: Intervention[];
}): EventContext => ({
  day: input.day ?? 40,
  tree,
  aggregate: (id) =>
    id === "US-NY-NYC" || id.startsWith("US-NY-NYC-") ? epi(input.active ?? 0) : emptyEpi(),
  capacity: () => 1e9,
  interventions: new Set(),
  entries: input.entries ?? [],
  strain: input.strain ?? 0,
  trustGovernment: input.trust ?? 0.35,
  trustPublicHealth: 0.5,
});

const memory = (...fired: string[]): EventMemory => ({
  fired: new Set(fired),
  lastDay: new Map(),
  counts: new Map(),
});

const firedIds = (ctx: EventContext, remembered: EventMemory): string[] =>
  evaluateEvents(DEFAULT_EVENTS, ctx, remembered).map((event) => event.id);

const sentences = (text: string): number =>
  text.split(/[.!?]+/).filter((part) => part.trim().length > 0).length;
const words = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

describe("prose gaps", () => {
  it("adds every new event with an act and a voice", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      expect(event, id).toBeDefined();
      expect(event?.act, id).toBeDefined();
      expect(["isac", "analyst", "human"], id).toContain(event?.voice);
    }
  });

  it("resolves every new archive id", () => {
    for (const id of NEW_ARCHIVE_IDS) expect(archiveById(id), id).toBeDefined();
  });

  it("links every new event that carries lore to an archive entry", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      if (!event?.lore) continue;
      expect(event.archiveId, id).toBeDefined();
      expect(archiveById(event.archiveId ?? ""), id).toBeDefined();
    }
  });

  it("back-indexes every new event in its archive entry", () => {
    for (const id of NEW_EVENT_IDS) {
      const event = byId.get(id);
      expect(event?.archiveId, id).toBeDefined();
      const entry = archiveById(event?.archiveId ?? "");
      expect(entry?.unlocks.eventIds ?? [], id).toContain(id);
    }
  });

  it("keeps ISAC lore within two sentences and twenty words", () => {
    for (const event of DEFAULT_EVENTS) {
      if (event.voice !== "isac" || !event.lore) continue;
      expect(sentences(event.lore), event.id).toBeLessThanOrEqual(2);
      expect(words(event.lore), event.id).toBeLessThanOrEqual(20);
    }
  });

  it("keeps every new event reachable from a realistic context", () => {
    const cases: Array<{ id: string; fired: string[]; ctx: EventContext }> = [
      {
        id: "civil-order-watch",
        fired: ["nyc-emergency"],
        ctx: context({ day: 20, strain: 55, trust: 0.35, active: 2_000 }),
      },
      {
        id: "unrest-unanswered",
        fired: ["civil-unrest"],
        ctx: context({ day: 30, strain: 50, trust: 0.15, active: 20_000 }),
      },
      {
        id: "riot-band",
        fired: ["civil-unrest"],
        ctx: context({ day: 40, strain: 95, trust: 0.1, active: 100_000 }),
      },
      {
        id: "pacification-holds",
        fired: ["occupied-city"],
        ctx: context({ day: 40, trust: 0.4, entries: [GUARD] }),
      },
      {
        id: "checkpoint-incident",
        fired: ["occupied-city"],
        ctx: context({ day: 40, trust: 0.2, entries: [GUARD] }),
      },
      {
        id: "retrial-unclaimed",
        fired: ["vaccine-retrial-offer"],
        ctx: context({ day: 60 }),
      },
    ];
    for (const entry of cases) {
      expect(firedIds(entry.ctx, memory(...entry.fired)), entry.id).toContain(entry.id);
    }
  });

  it("never fires the unanswered-unrest and riot beats on the same day", () => {
    for (const strain of [0, 20, 40, 60, 80, 95, 100]) {
      for (const trust of [0.05, 0.1, 0.15, 0.19, 0.25, 0.4]) {
        for (const active of [0, 5_000, 50_000, 200_000]) {
          const ids = firedIds(context({ day: 40, strain, trust, active }), memory("civil-unrest"));
          const both = ids.includes("unrest-unanswered") && ids.includes("riot-band");
          expect(both, `${strain}/${trust}/${active}`).toBe(false);
        }
      }
    }
  });

  it("rewrites the register defects out of the fixed bodies", () => {
    const metaCopy = [
      "The player must re-issue",
      "Re-issue mass vaccination from the response controls",
    ];
    for (const id of ["vaccine-safety-shock", "vaccine-retrial-offer"]) {
      const body = byId.get(id)?.body ?? "";
      for (const copy of metaCopy) expect(body.includes(copy), id).toBe(false);
    }
  });
});
