/**
 * Civilian impact parameter sweeps for Dollar Flu.
 *
 * Sweeps the civilian impact multipliers and token placement variants
 * to measure their effect on travel scale, compliance, contact rates,
 * and overall outcomes.
 *
 * Run: ~/.bun/bin/bun run scripts/civilian-impact-sweep.ts
 */
import { PRESETS } from "@/sim/presets";
import { createSandboxStore } from "@/store/sandbox";
import { RunSweep, RunResult } from "./runSweep";
import {
  civilianTransportScale,
  civilianComplianceMultiplier,
  civilianContactMultiplier,
  previewTokenPlacement,
  DispatchTokenKind,
  DISPATCH_TOKEN_KINDS,
  initialCivilianImpact,
  advanceCivilianImpact,
  type CivilianImpactState,
  type CivilianImpactReading,
} from "@/sim/civilian-impact";
import { kpis } from "@/lib/series";
import type { RunConfig } from "@/sim/types";

interface CivilianCustomMetrics {
  transportScale: number;
  contactMultiplier: number;
  complianceMultiplier: number;
  worstDomain: "transport" | "logistics" | "unrest" | "financial" | "vip";
  worstRung: "steady" | "uneasy" | "strained" | "breaking";
  totalTokens: number;
  tokenKinds: Record<DispatchTokenKind, number>;
}

// Canon preset with 5000 initial infections (canon mode)
const CANON_CONFIG = { ...PRESETS.canon, seed: 7 };
const EXTRAPOLATED_CONFIG = { ...PRESETS.extrapolated, seed: 7 };

async function runCanon() {
  const sweep = new RunSweep<CivilianCustomMetrics>()
    .withSeeds([7, 42, 1234])
    .withDays(60)
    .withStep((store, day) => {
      // Step civilian impact each day
      const state = store.getState();
      const epi = state.history.at(state.day);
      const input = {
        day,
        trust: state.config.trustPublicHealth ?? 0.5,
        strain: state.config.strain ?? 0,
        activeShare:
          state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
        usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
        hospitalLoad: epi
          ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
          : 0,
        kinds: state.config.interventions.map((i) => i.kind),
        powerStress: 0, // Not tracked in current engine, assume 0
        tokens: [],
      };

      const civilianState = state.civilianImpact ?? initialCivilianImpact();
      const updated = advanceCivilianImpact(civilianState, input);
      state.civilianImpact = updated;
    })
    .withCustomMetrics((store, finalState, standardMetrics) => {
      const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
      const reading = civilianState
        ? {
            ...civilianState,
            transportScale: civilianTransportScale(civilianState),
            contactMultiplier: civilianContactMultiplier(civilianState),
            complianceMultiplier: civilianComplianceMultiplier(civilianState),
            worst: Object.keys(civilianState.domains).reduce((a, b) =>
              civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
            ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
          }
        : ({
            transportScale: 1,
            contactMultiplier: 1,
            complianceMultiplier: 1,
            worst: "transport",
          } as CivilianImpactState);

      return {
        transportScale: reading.transportScale,
        contactMultiplier: reading.contactMultiplier,
        complianceMultiplier: reading.complianceMultiplier,
        worstDomain: reading.worst,
        worstRung:
          reading.domains[reading.worst].level >= 0.7
            ? "breaking"
            : reading.domains[reading.worst].level >= 0.4
              ? "strained"
              : reading.domains[reading.worst].level >= 0.15
                ? "uneasy"
                : "steady",
        totalTokens: 0,
        tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
      };
    });

  const canonResults = await sweep.run();

  console.log("Canon preset (5000 initial infections):");
  console.log(
    sweep.compare(canonResults, ["transportScale", "contactMultiplier", "complianceMultiplier"]),
  );

  return canonResults;
}

async function runExtrapolated() {
  const sweep = new RunSweep<CivilianCustomMetrics>()
    .withSeeds([7, 42, 1234])
    .withDays(60)
    .withStep((store, day) => {
      // Step civilian impact each day
      const state = store.getState();
      const epi = state.history.at(state.day);
      const input = {
        day,
        trust: state.config.trustPublicHealth ?? 0.5,
        strain: state.config.strain ?? 0,
        activeShare:
          state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
        usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
        hospitalLoad: epi
          ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
          : 0,
        kinds: state.config.interventions.map((i) => i.kind),
        powerStress: 0,
        tokens: [],
      };

      const civilianState = state.civilianImpact ?? initialCivilianImpact();
      const updated = advanceCivilianImpact(civilianState, input);
      state.civilianImpact = updated;
    })
    .withCustomMetrics((store, finalState, standardMetrics) => {
      const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
      const reading = civilianState
        ? {
            ...civilianState,
            transportScale: civilianTransportScale(civilianState),
            contactMultiplier: civilianContactMultiplier(civilianState),
            complianceMultiplier: civilianComplianceMultiplier(civilianState),
            worst: Object.keys(civilianState.domains).reduce((a, b) =>
              civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
            ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
          }
        : ({
            transportScale: 1,
            contactMultiplier: 1,
            complianceMultiplier: 1,
            worst: "transport",
          } as CivilianImpactState);

      return {
        transportScale: reading.transportScale,
        contactMultiplier: reading.contactMultiplier,
        complianceMultiplier: reading.complianceMultiplier,
        worstDomain: reading.worst,
        worstRung:
          reading.domains[reading.worst].level >= 0.7
            ? "breaking"
            : reading.domains[reading.worst].level >= 0.4
              ? "strained"
              : reading.domains[reading.worst].level >= 0.15
                ? "uneasy"
                : "steady",
        totalTokens: 0,
        tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
      };
    });

  const extrapolatedResults = await sweep.run();

  console.log("\nExtrapolated preset (canon params, 500 infections):");
  console.log(
    sweep.compare(extrapolatedResults, [
      "transportScale",
      "contactMultiplier",
      "complianceMultiplier",
    ]),
  );

  return extrapolatedResults;
}

async function runTokenPlacementSweep() {
  console.log("\nToken placement sweeps (canon preset, seed 42):");

  const tokenKinds: DispatchTokenKind[] = [
    "checkpoint",
    "supplyDepot",
    "awareness",
    "financialRelief",
  ];
  const tokenCounts = [0, 4, 16];

  for (const count of tokenCounts) {
    for (const kind of tokenKinds) {
      const sweep = new RunSweep<CivilianCustomMetrics>()
        .withSeeds([42])
        .withDays(60)
        .withStep((store, day) => {
          const state = store.getState();
          const epi = state.history.at(state.day);
          const input = {
            day,
            trust: state.config.trustPublicHealth ?? 0.5,
            strain: state.config.strain ?? 0,
            activeShare:
              state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
            usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
            hospitalLoad: epi
              ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
              : 0,
            kinds: state.config.interventions.map((i) => i.kind),
            powerStress: 0,
            tokens: [],
          };

          const civilianState = state.civilianImpact ?? initialCivilianImpact();
          const updated = advanceCivilianImpact(civilianState, input);
          state.civilianImpact = updated;
        })
        .withCustomMetrics((store, finalState, standardMetrics) => {
          const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
          const reading = civilianState
            ? {
                ...civilianState,
                transportScale: civilianTransportScale(civilianState),
                contactMultiplier: civilianContactMultiplier(civilianState),
                complianceMultiplier: civilianComplianceMultiplier(civilianState),
                worst: Object.keys(civilianState.domains).reduce((a, b) =>
                  civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
                ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
              }
            : ({
                transportScale: 1,
                contactMultiplier: 1,
                complianceMultiplier: 1,
                worst: "transport",
              } as CivilianImpactState);

          return {
            transportScale: reading.transportScale,
            contactMultiplier: reading.contactMultiplier,
            complianceMultiplier: reading.complianceMultiplier,
            worstDomain: reading.worst,
            worstRung:
              reading.domains[reading.worst].level >= 0.7
                ? "breaking"
                : reading.domains[reading.worst].level >= 0.4
                  ? "strained"
                  : reading.domains[reading.worst].level >= 0.15
                    ? "uneasy"
                    : "steady",
            totalTokens: count,
            tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
          };
        });

      const results = await sweep.run();

      console.log(`Token ${kind} x ${count} tokens:`);
      console.log(
        sweep.compare(results, [
          "transportScale",
          "contactMultiplier",
          "complianceMultiplier",
          "worstRung",
        ]),
      );
    }
  }
}

async function runMultiplierSweeps() {
  console.log("\nCivilian impact multiplier sweeps (canon preset, seed 42):");

  const multipliers = [0.5, 0.75, 1.0, 1.5, 2.0];

  // Transport scale multiplier
  console.log("\nTransport scale multiplier (0.5 → 2.0):");
  for (const mult of multipliers) {
    const sweep = new RunSweep<CivilianCustomMetrics>()
      .withSeeds([42])
      .withDays(60)
      .withStep((store, day) => {
        const state = store.getState();
        const epi = state.history.at(state.day);
        const input = {
          day,
          trust: state.config.trustPublicHealth ?? 0.5,
          strain: state.config.strain ?? 0,
          activeShare:
            state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
          usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
          hospitalLoad: epi
            ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
            : 0,
          kinds: state.config.interventions.map((i) => i.kind),
          powerStress: 0,
          tokens: [],
        };

        const civilianState = state.civilianImpact ?? initialCivilianImpact();
        const updated = advanceCivilianImpact(civilianState, input);
        state.civilianImpact = updated;

        // Apply multiplier to transport scale
        if (updated.domains.transport) {
          updated.domains.transport.level *= mult;
        }
      })
      .withCustomMetrics((store, finalState, standardMetrics) => {
        const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
        const reading = civilianState
          ? {
              ...civilianState,
              transportScale: civilianTransportScale(civilianState),
              contactMultiplier: civilianContactMultiplier(civilianState),
              complianceMultiplier: civilianComplianceMultiplier(civilianState),
              worst: Object.keys(civilianState.domains).reduce((a, b) =>
                civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
              ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
            }
          : ({
              transportScale: 1,
              contactMultiplier: 1,
              complianceMultiplier: 1,
              worst: "transport",
            } as CivilianImpactState);

        return {
          transportScale: reading.transportScale,
          contactMultiplier: reading.contactMultiplier,
          complianceMultiplier: reading.complianceMultiplier,
          worstDomain: reading.worst,
          worstRung:
            reading.domains[reading.worst].level >= 0.7
              ? "breaking"
              : reading.domains[reading.worst].level >= 0.4
                ? "strained"
                : reading.domains[reading.worst].level >= 0.15
                  ? "uneasy"
                  : "steady",
          totalTokens: 0,
          tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
        };
      });

    const results = await sweep.run();
    console.log(`  Multiplier ${mult}: ${sweep.compare(results, ["transportScale"])}`);
  }

  // Compliance multiplier
  console.log("\nCompliance multiplier (0.5 → 2.0):");
  for (const mult of multipliers) {
    const sweep = new RunSweep<CivilianCustomMetrics>()
      .withSeeds([42])
      .withDays(60)
      .withStep((store, day) => {
        const state = store.getState();
        const epi = state.history.at(state.day);
        const input = {
          day,
          trust: state.config.trustPublicHealth ?? 0.5,
          strain: state.config.strain ?? 0,
          activeShare:
            state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
          usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
          hospitalLoad: epi
            ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
            : 0,
          kinds: state.config.interventions.map((i) => i.kind),
          powerStress: 0,
          tokens: [],
        };

        const civilianState = state.civilianImpact ?? initialCivilianImpact();
        const updated = advanceCivilianImpact(civilianState, input);
        state.civilianImpact = updated;

        // Apply multiplier to financial level (affects compliance)
        if (updated.domains.financial) {
          updated.domains.financial.level *= mult;
        }
      })
      .withCustomMetrics((store, finalState, standardMetrics) => {
        const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
        const reading = civilianState
          ? {
              ...civilianState,
              transportScale: civilianTransportScale(civilianState),
              contactMultiplier: civilianContactMultiplier(civilianState),
              complianceMultiplier: civilianComplianceMultiplier(civilianState),
              worst: Object.keys(civilianState.domains).reduce((a, b) =>
                civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
              ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
            }
          : ({
              transportScale: 1,
              contactMultiplier: 1,
              complianceMultiplier: 1,
              worst: "transport",
            } as CivilianImpactState);

        return {
          transportScale: reading.transportScale,
          contactMultiplier: reading.contactMultiplier,
          complianceMultiplier: reading.complianceMultiplier,
          worstDomain: reading.worst,
          worstRung:
            reading.domains[reading.worst].level >= 0.7
              ? "breaking"
              : reading.domains[reading.worst].level >= 0.4
                ? "strained"
                : reading.domains[reading.worst].level >= 0.15
                  ? "uneasy"
                  : "steady",
          totalTokens: 0,
          tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
        };
      });

    const results = await sweep.run();
    console.log(`  Multiplier ${mult}: ${sweep.compare(results, ["complianceMultiplier"])}`);
  }

  // Contact multiplier
  console.log("\nContact multiplier (0.5 → 2.0):");
  for (const mult of multipliers) {
    const sweep = new RunSweep<CivilianCustomMetrics>()
      .withSeeds([42])
      .withDays(60)
      .withStep((store, day) => {
        const state = store.getState();
        const epi = state.history.at(state.day);
        const input = {
          day,
          trust: state.config.trustPublicHealth ?? 0.5,
          strain: state.config.strain ?? 0,
          activeShare:
            state.history.at(state.day)?.aggregates.get("WORLD")?.active / WORLD_POPULATION ?? 0,
          usDeaths: state.history.at(state.day)?.aggregates.get("US")?.d ?? 0,
          hospitalLoad: epi
            ? (kpis(epi, "WORLD", state.config.params).hospitalized / epi?.capacity ?? 0)
            : 0,
          kinds: state.config.interventions.map((i) => i.kind),
          powerStress: 0,
          tokens: [],
        };

        const civilianState = state.civilianImpact ?? initialCivilianImpact();
        const updated = advanceCivilianImpact(civilianState, input);
        state.civilianImpact = updated;

        // Apply multiplier to unrest level (affects contact)
        if (updated.domains.unrest) {
          updated.domains.unrest.level *= mult;
        }
      })
      .withCustomMetrics((store, finalState, standardMetrics) => {
        const civilianState = finalState.civilianImpact ?? initialCivilianImpact();
        const reading = civilianState
          ? {
              ...civilianState,
              transportScale: civilianTransportScale(civilianState),
              contactMultiplier: civilianContactMultiplier(civilianState),
              complianceMultiplier: civilianComplianceMultiplier(civilianState),
              worst: Object.keys(civilianState.domains).reduce((a, b) =>
                civilianState.domains[a].level > civilianState.domains[b].level ? a : b,
              ) as "transport" | "logistics" | "unrest" | "financial" | "vip",
            }
          : ({
              transportScale: 1,
              contactMultiplier: 1,
              complianceMultiplier: 1,
              worst: "transport",
            } as CivilianImpactState);

        return {
          transportScale: reading.transportScale,
          contactMultiplier: reading.contactMultiplier,
          complianceMultiplier: reading.complianceMultiplier,
          worstDomain: reading.worst,
          worstRung:
            reading.domains[reading.worst].level >= 0.7
              ? "breaking"
              : reading.domains[reading.worst].level >= 0.4
                ? "strained"
                : reading.domains[reading.worst].level >= 0.15
                  ? "uneasy"
                  : "steady",
          totalTokens: 0,
          tokenKinds: { checkpoint: 0, supplyDepot: 0, awareness: 0, financialRelief: 0 },
        };
      });

    const results = await sweep.run();
    console.log(`  Multiplier ${mult}: ${sweep.compare(results, ["contactMultiplier"])}`);
  }
}

// World population constant from patch tree
import { buildPatchTree } from "@/sim/tree";
import { POPULATION_ROWS, PATCH_META } from "@/data/populations";

const PATCH_TREE = buildPatchTree(POPULATION_ROWS, PATCH_META);
const WORLD_POPULATION = PATCH_TREE.nodes.get("WORLD")?.population ?? 1;

async function main() {
  try {
    console.log("=== Civilian Impact Sweeps ===\n");

    await runCanon();
    await runExtrapolated();
    await runMultiplierSweeps();
    await runTokenPlacementSweep();

    console.log("\n=== Sweeps complete ===");
  } catch (err) {
    console.error("Error running sweeps:", err);
    process.exit(1);
  }
}

main();
