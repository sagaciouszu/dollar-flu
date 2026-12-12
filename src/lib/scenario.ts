import { z } from "zod";
import { appConfig } from "@/config/app";
import type { RunConfig } from "@/sim/types";

export const SHARE_PREFIX = "DF1";
export const CURRENT_VERSION = 1;
const STORAGE_KEY = "dollar-flu.scenarios";

type SharePayload = Record<string, unknown>;

/** Brings a payload at version N to version N + 1. Add an entry when CURRENT_VERSION rises. */
export const MIGRATIONS: Record<number, (payload: SharePayload) => SharePayload> = {};

export class ShareCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShareCodeError";
  }
}

function supportedVersions(): string {
  return Array.from({ length: CURRENT_VERSION }, (_, index) => index + 1).join(", ");
}

const ParamsSchema = z.object({
  r0: z.number(),
  incubationDays: z.number(),
  infectiousDays: z.number(),
  cfr: z.number(),
  cfrOverwhelmed: z.number(),
  hospFraction: z.number(),
  hospDays: z.number(),
  capacityPer100k: z.number(),
  initialImmuneFraction: z.number().optional(),
  presymptomaticInfectiousness: z.number().optional(),
  vaccineEfficacy: z.number().optional(),
});

const SeverityProfileSchema = z.object({
  restriction: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  enforcement: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  legality: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  coverage: z.number().min(0).max(1),
});

const InterventionSchema = z.object({
  kind: z.enum([
    "isolation",
    "ringVax",
    "massVax",
    "schoolClosure",
    "workplace",
    "masking",
    "gatheringLimit",
    "lockdown",
    "curfew",
    "travelDomestic",
    "travelIntl",
    "travelQuarantine",
    "surge",
    "bankHoliday",
    "depositGuarantee",
    "reassurance",
    "guardDeployment",
  ]),
  startDay: z.number(),
  endDay: z.number().optional(),
  strength: z.number(),
  severity: SeverityProfileSchema.optional(),
});

const DirectiveIdSchema = z.enum([
  "suspend-intl-travel",
  "ground-domestic-travel",
  "close-schools",
  "close-workplaces",
  "mask-up",
  "isolate-cases",
  "surge-beds",
  "bank-holiday",
  "guarantee-deposits",
  "limit-gatherings",
  "order-lockdown",
  "impose-curfew",
  "quarantine-arrivals",
  "public-address",
  "address-city-major",
  "deploy-guard",
]);

const ScriptedBeatSchema = z.object({
  id: z.string(),
  day: z.number().int().min(0).max(720),
  level: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  patch: z.string().optional(),
  title: z.string(),
  body: z.string(),
  lore: z.string().optional(),
  severity: z.enum(["info", "warning", "danger", "success"]),
  topic: z.string().optional(),
  chapter: z.string().optional(),
  actions: z.array(DirectiveIdSchema).optional(),
});

export const RunConfigSchema = z.object({
  seed: z.number().int(),
  startDate: z.string(),
  params: ParamsSchema,
  interventions: z.array(InterventionSchema),
  autoResponse: z.enum(["off", "standard", "aggressive"]),
  initialInfections: z.number(),
  seedLocation: z.string().nullable(),
  responseLagDays: z.number(),
  panicBehavior: z.boolean(),
  trust: z.number().optional(),
  trustGovernment: z.number().optional(),
  trustPublicHealth: z.number().optional(),
  strain: z.number().optional(),
  vaccineDoses: z.number().optional(),
  cashRouteMultiplier: z.number().optional(),
  adherenceDecay: z.boolean().optional(),
  story: z.enum(["canon", "containment"]).optional(),
  script: z.array(ScriptedBeatSchema).optional(),
});

/** A saved scenario is inputs only - never results. */
export const ScenarioSchema = z
  .object({
    v: z.literal(CURRENT_VERSION),
    name: z.string().min(1),
    createdAt: z.string(),
    app: z.string().optional(),
    config: RunConfigSchema,
  })
  .strict();

export type Scenario = z.infer<typeof ScenarioSchema>;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string {
  const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeShareCode(scenario: Scenario): string {
  const payload = { ...scenario, v: CURRENT_VERSION, app: appConfig.version };
  return `${SHARE_PREFIX}.${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeShareCode(code: string): Scenario {
  const [prefix, payload] = code.trim().split(".");
  if (prefix !== SHARE_PREFIX || !payload) {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(payload));
  } catch {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  const version = (parsed as { v?: unknown }).v;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new ShareCodeError(
      `Unsupported share code version: ${String(version)} (supported: ${supportedVersions()})`,
    );
  }
  if (version > CURRENT_VERSION) {
    throw new ShareCodeError(
      `Unsupported share code version: ${version} (supported: ${supportedVersions()})`,
    );
  }
  let migrated = parsed as SharePayload;
  for (let from = version; from < CURRENT_VERSION; from += 1) {
    const migrate = MIGRATIONS[from];
    if (!migrate) {
      throw new ShareCodeError(
        `No migration from share code version ${from} (supported: ${supportedVersions()})`,
      );
    }
    migrated = migrate(migrated);
  }
  return ScenarioSchema.parse({ ...migrated, v: CURRENT_VERSION });
}

function storageOrDefault(storage?: Storage): Storage {
  return storage ?? window.localStorage;
}

export function listScenarios(storage?: Storage): Scenario[] {
  const raw = storageOrDefault(storage).getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return z.array(ScenarioSchema).parse(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveScenario(scenario: Scenario, storage?: Storage): void {
  const rest = listScenarios(storage).filter((entry) => entry.name !== scenario.name);
  storageOrDefault(storage).setItem(STORAGE_KEY, JSON.stringify([scenario, ...rest]));
}

export function deleteScenario(name: string, storage?: Storage): void {
  const rest = listScenarios(storage).filter((entry) => entry.name !== name);
  storageOrDefault(storage).setItem(STORAGE_KEY, JSON.stringify(rest));
}

export function loadScenario(name: string, storage?: Storage): Scenario | null {
  return listScenarios(storage).find((entry) => entry.name === name) ?? null;
}

export function scenarioFromConfig(name: string, config: RunConfig): Scenario {
  return {
    v: CURRENT_VERSION,
    name,
    createdAt: new Date().toISOString().slice(0, 10),
    config,
  };
}

export function scenarioPermalink(scenario: Scenario, base?: string): string {
  const root =
    base ??
    (typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "");
  return `${root}?seed=${encodeShareCode(scenario)}`;
}
