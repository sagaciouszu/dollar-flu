/**
 * Guard line sweep for Dollar Flu.
 *
 * Puts the Guard on the street at a fixed day and measures what the line
 * does to the run: the collapse day, the peak hospital load and the trust
 * floor. Master has one Guard severity profile (deploy-guard); the staged
 * ladder lives on the design line, so stages here are the Guard orders the
 * checkout actually carries.
 *
 * Run: ~/.bun/bin/bun run --tsconfig-override tsconfig.app.json scripts/guard-sweep.ts
 * Knobs: GUARD_SWEEP_SEEDS (default 7,42,1234), GUARD_SWEEP_STAGES (default 1,5).
 * This is a report, not a gate: it asserts nothing.
 */
import { kpis } from "@/lib/series";
import { HORIZON_DAYS } from "@/sim/interventions";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import { createSandboxStore } from "@/store/sandbox";

const SEEDS = (process.env.GUARD_SWEEP_SEEDS ?? "7,42,1234").split(",").map(Number);
const STAGE_COUNTS = (process.env.GUARD_SWEEP_STAGES ?? "1,5").split(",").map(Number);
const ORDER_DAY = 5;

/** The Guard orders this checkout carries, in the order a desk would sign them. */
export const GUARD_ORDERS = [
  "deploy-guard",
  "guard-the-cordon",
  "replace-the-morgue-staff",
  "guard-the-market",
  "guard-the-block",
] as const;

const runOne = (seed: number, stages: number) => {
  const store = createSandboxStore({ seed: () => seed });
  store.getState().start({ ...PRESETS.canon, seed });
  let peakLoad = 0;
  let trustFloor = 1;
  const issued: string[] = [];
  for (let day = 0; day < HORIZON_DAYS; day++) {
    if (day === ORDER_DAY) {
      for (const id of GUARD_ORDERS.slice(0, stages)) {
        if (store.getState().issueDirective(id, { eventId: `guard-${id}`, level: 2 })) {
          issued.push(id);
        }
      }
    }
    store.getState().stepOnce();
    const state = store.getState();
    const snapshot = state.history.at(state.day);
    if (snapshot) {
      const k = kpis(snapshot, "WORLD", state.config.params);
      if (k.capacity > 0) peakLoad = Math.max(peakLoad, k.hospitalized / k.capacity);
    }
    trustFloor = Math.min(trustFloor, resolveTrust(state.config, "contact"));
    if (state.runEnd !== null) break;
  }
  const final = store.getState();
  return {
    end: final.runEnd ?? "open",
    day: final.day,
    peakLoad,
    trustFloor,
    issued,
  };
};

for (const stages of STAGE_COUNTS) {
  console.log(`--- ${stages} Guard order${stages === 1 ? "" : "s"} ---`);
  for (const seed of SEEDS) {
    const { end, day, peakLoad, trustFloor, issued } = runOne(seed, stages);
    console.log(
      `seed ${seed}: ${end} at D${day} · peak load ${(peakLoad * 100).toFixed(0)}% · trust floor ${(trustFloor * 100).toFixed(0)}% · issued ${issued.length}`,
    );
  }
}
