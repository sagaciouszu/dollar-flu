import { DEFAULT_TRUST } from "@/sim/resources";
import type { InterventionKind } from "@/sim/types";
import type { EventDef } from "./runtime";
import {
  activeOf,
  compact,
  endedTravelRecently,
  governmentTrustOf,
  isActiveEntry,
  massVaxPresent,
  measurePresent,
  publicHealthTrustOf,
  worldCasesFalling,
} from "./runtime";

export const AMBIENT_EVENTS: EventDef[] = [
  {
    id: "inoculation-mandate",
    minDay: 40,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, medical-legal review",
    archiveId: "GP-05-01",
    related: ["GP-05-08", "GP-06-03"],
    level: 1,
    title: "The mandate question",
    body: "Doses are available and uptake is not keeping pace with the curve. The desk can make inoculation compulsory: a single order, effective at once, and one the agency cannot recall once it is signed. Counsel reads the order as legally exposed, and the street will read it as consent withdrawn. The alternative is the slower work of persuasion, and the time it costs.",
    severity: "warning",
    requires: ["vaccine-release"],
    repeat: { cooldownDays: 90, max: 1 },
    when: (ctx) => (ctx.vaccineEfficacy ?? 1) > 0.1 && ctx.aggregate("US").d >= 20_000,
    lore: "A mandate converts a medical question into a question about the state's right to your body. The record will show which way this desk answered.",
    actions: ["order-mandatory-vax", "public-address"],
  },
  {
    id: "protest",
    minDay: 15,
    act: 2,
    voice: "human",
    attribution: "Street interview, Lower Manhattan",
    archiveId: "GP-06-02",
    related: ["GP-06-03"],
    level: 1,
    title: "Protests against the restrictions",
    body: "Sustained restrictions and sinking confidence spill into the streets. Crowds demand the measures be lifted or softened.",
    severity: "warning",
    repeat: { cooldownDays: 30 },
    when: (ctx) => (ctx.strain ?? 0) > 60 && (ctx.trustGovernment ?? DEFAULT_TRUST) < 0.3,
    effects: { trustGovernment: -0.02 },
    stats: (ctx) => [
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
      {
        label: "Gov trust",
        value: Math.round((ctx.trustGovernment ?? DEFAULT_TRUST) * 100) + "%",
      },
    ],
  },
  {
    id: "confidence-falters",
    minDay: 8,
    act: 2,
    voice: "analyst",
    attribution: "SHD analyst desk, polling summary",
    archiveId: "GP-06-02",
    related: ["GP-06-01", "GP-06-03"],
    level: 1,
    title: "Confidence falters",
    body: "Polling and street reports agree: faith in the response is falling faster than the outbreak is slowing.",
    severity: "warning",
    requires: ["nyc-emergency"],
    repeat: { cooldownDays: 20, max: 4 },
    when: (ctx) =>
      governmentTrustOf(ctx) < 0.25 || ((ctx.strain ?? 0) >= 40 && governmentTrustOf(ctx) < 0.35),
    stats: (ctx) => [
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "Legitimacy is the one resource with no stockpile. An address buys belief at the price of doing nothing about the outbreak; a concession buys calm by letting the outbreak run; enforcement buys order and spends the rest. The desk cannot have all three, and the street knows it.",
    actions: ["public-address", "impose-curfew", "order-lockdown"],
  },
  {
    id: "civil-unrest",
    minDay: 10,
    act: 2,
    voice: "human",
    attribution: "Borough stringer report, compiled by the SHD desk",
    archiveId: "GP-06-04",
    related: ["GP-06-02", "GP-03-02"],
    level: 2,
    patch: "US-NY-NYC-BX",
    title: "Civil unrest",
    body: "Crowds confront checkpoints as confidence in the government falls. Stores are shuttered; two precincts report looting.",
    severity: "danger",
    requires: ["nyc-emergency"],
    repeat: { cooldownDays: 25, max: 3 },
    when: (ctx) => governmentTrustOf(ctx) < 0.22,
    effects: { trustGovernment: -0.03 },
    stats: (ctx) => [
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
    ],
    lore: "Order is a resource like any other. A curfew buys the streets back and spends legitimacy; a deposit guarantee or a public concession restores belief and lets the outbreak run. Enforcement and reassurance pull in opposite directions. Decide which you can afford to lose before the crowd does.",
    actions: ["address-city-major", "deploy-guard", "guarantee-deposits", "order-lockdown"],
  },
  {
    id: "occupied-city",
    minDay: 12,
    act: 2,
    voice: "human",
    attribution: "Community radio, Brooklyn, transcribed",
    archiveId: "GP-03-03",
    related: ["GP-06-04", "GP-03-01"],
    level: 2,
    patch: "US-NY-NYC-BK",
    title: "The city under guard",
    body: "Armoured vehicles at intersections, ID checks at subway entrances, and a curfew that does not end. Residents describe the borough as occupied.",
    severity: "danger",
    repeat: { cooldownDays: 30, max: 3 },
    when: (ctx) => measurePresent(ctx, "guardDeployment"),
    effects: { trustGovernment: -0.04 },
    stats: (ctx) => [{ label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" }],
    lore: "This is the part the order did not mention: the guard does not leave when the streets go quiet, because the quiet is the reason it stays. Every checkpoint is a reminder of who ordered it. The trust it spends now is spent for good. There is no ceremony for standing down, and no way to un-occupy a memory.",
    actions: ["address-city-major"],
  },
  {
    id: "protest-unrest",
    minDay: 20,
    act: 4,
    voice: "human",
    attribution: "NYPD radio traffic, transcribed",
    archiveId: "GP-06-04",
    related: ["GP-06-02", "GP-06-03"],
    level: 1,
    title: "Protest unrest escalates",
    body: "The demonstrations against the restrictions turn into sustained unrest: roadblocks, station occupations and clashes at checkpoints as strain mounts and confidence in the government stays low.",
    severity: "danger",
    nature: "emergent",
    requires: ["protest"],
    repeat: { cooldownDays: 45 },
    when: (ctx) => {
      const restrictive: InterventionKind[] = [
        "lockdown",
        "workplace",
        "curfew",
        "schoolClosure",
        "gatheringLimit",
      ];
      return (
        (ctx.strain ?? 0) >= 70 &&
        governmentTrustOf(ctx) < 0.3 &&
        restrictive.some((kind) => measurePresent(ctx, kind))
      );
    },
    effects: { trustGovernment: -0.03 },
    stats: (ctx) => [
      { label: "Strain", value: String(Math.round(ctx.strain ?? 0)) },
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "misinformation-wave",
    minDay: 14,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, information environment note",
    archiveId: "GP-05-04",
    related: ["GP-05-02", "GP-05-01"],
    level: 1,
    title: "Misinformation wave",
    body: "A coordinated rumour wave about the vaccine campaign sweeps the networks. Confidence in public-health authorities falls and adherence at vaccination sites drops while the wave runs its course.",
    severity: "warning",
    nature: "emergent",
    repeat: { cooldownDays: 60 },
    when: (ctx) =>
      massVaxPresent(ctx) && (publicHealthTrustOf(ctx) < 0.5 || governmentTrustOf(ctx) < 0.35),
    effects: {
      trustPublicHealth: -0.04,
      measure: { kind: "massVax", strength: 0, days: 21 },
    },
    stats: (ctx) => [
      { label: "PH trust", value: Math.round(publicHealthTrustOf(ctx) * 100) + "%" },
      { label: "Gov trust", value: Math.round(governmentTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "vaccine-fallout",
    minDay: 40,
    act: 4,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine confidence note",
    archiveId: "GP-06-05",
    related: ["GP-05-06", "GP-05-04"],
    level: 1,
    title: "Vaccine fallout",
    body: "The stockpile campaign is over and the argument about it is not. Doses are recalled from every site, lot numbers are read on the evening bulletins, and the queues outside the vaccination tents turn into crowds with signs. The rumour set is familiar: the vaccine caused the cases, the trial was built to fail, the doses were never vaccine. Each version is more useful to its believers than the null result. Public-health trust is falling across every medical intervention, vaccination included. The protests are small and local for now. The next campaign will be judged before it is read out.",
    severity: "warning",
    nature: "emergent",
    requires: ["vaccine-trial-failure"],
    repeat: { cooldownDays: 30, max: 2 },
    when: () => true,
    effects: { trustPublicHealth: -0.04 },
    stats: (ctx) => [
      { label: "PH trust", value: Math.round(publicHealthTrustOf(ctx) * 100) + "%" },
    ],
  },
  {
    id: "vaccine-retrial-result",
    minDay: 60,
    act: 5,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine efficacy readout",
    archiveId: "GP-05-08",
    related: ["GP-05-07", "GP-05-01"],
    level: 1,
    title: "Retrial readout",
    body: "Sixty days into the second campaign the readout arrives and the confidence is not there to receive it. The admissions curve separates from the comparison group, but the interval is wide and the public has heard a promise before. Attendance at the sites falls; the board suspends the campaign for three weeks pending a messaging review. The trial did not fail. The argument around it did, and the pause is paid for in doses that will not be administered.",
    severity: "warning",
    nature: "emergent",
    requires: ["vaccine-retrial-offer"],
    repeat: { cooldownDays: 60, max: 1 },
    when: (ctx) =>
      publicHealthTrustOf(ctx) < 0.4 &&
      (ctx.entries ?? []).some(
        (entry) =>
          entry.kind === "massVax" &&
          entry.strength > 0 &&
          isActiveEntry(ctx, entry) &&
          ctx.day - entry.startDay >= 60,
      ),
    effects: {
      trustPublicHealth: -0.05,
      measure: { kind: "massVax", strength: 0, days: 21 },
    },
  },
  {
    id: "vaccine-retrial-success",
    minDay: 60,
    act: 5,
    voice: "analyst",
    attribution: "SHD analyst desk, vaccine efficacy readout",
    archiveId: "GP-05-08",
    related: ["GP-05-07", "GP-05-01"],
    level: 1,
    title: "Retrial readout: protection",
    body: "Sixty days into the second campaign the readout arrives. Among recipients the hospital admissions curve separates from the comparison group; the death curve separates later and less cleanly. The effect belongs to a small treated cohort. Doses, not intent, remain the constraint, and the confidence interval is still wide. The campaign continues while supply allows, and the null result stays in the record beside this one. The archive does not get to keep only the flattering page.",
    severity: "success",
    nature: "emergent",
    requires: ["vaccine-retrial-offer"],
    repeat: { cooldownDays: 60, max: 1 },
    when: (ctx) =>
      publicHealthTrustOf(ctx) >= 0.4 &&
      (ctx.entries ?? []).some(
        (entry) =>
          entry.kind === "massVax" &&
          entry.strength > 0 &&
          isActiveEntry(ctx, entry) &&
          ctx.day - entry.startDay >= 60,
      ),
    effects: {
      trustPublicHealth: 0.05,
      measure: { kind: "massVax", strength: 0.45, days: 120 },
    },
  },
  {
    id: "travel-rebound",
    minDay: 7,
    act: 3,
    voice: "analyst",
    attribution: "SHD analyst desk, border note",
    archiveId: "GP-02-04",
    related: ["GP-02-03", "GP-02-01"],
    level: 0,
    title: "Travel rebounds",
    body: "With a travel measure recently lifted and active cases falling worldwide, bookings surge and routes reopen faster than surveillance can be rebuilt. Importation risk rises again behind the improving curve.",
    severity: "warning",
    nature: "emergent",
    repeat: { cooldownDays: 30 },
    when: (ctx) => endedTravelRecently(ctx) && worldCasesFalling(ctx),
    stats: (ctx) => [
      { label: "World active", value: compact(activeOf(ctx.aggregate("WORLD"))) },
      {
        label: "Trend",
        value:
          ctx.worldActiveDelta !== undefined
            ? ctx.worldActiveDelta < 0
              ? "falling"
              : "rising"
            : worldCasesFalling(ctx)
              ? "falling"
              : "unknown",
      },
    ],
  },
  {
    id: "radio-call-in",
    act: 2,
    voice: "human",
    attribution: "WABC radio, call-in segment",
    archiveId: "GP-04-02",
    related: ["GP-02-03"],
    level: 1,
    minDay: 15,
    title: "Talk radio takes the outbreak",
    body: "Callers trade rumours about the quarantine: a nurse who says the wards are full, a driver who says the checkpoints are not, a man who says the government is lying about the count. The host lets each one run.",
    severity: "info",
    requires: ["us-first-cases"],
    repeat: { cooldownDays: 21, max: 3 },
  },
];
