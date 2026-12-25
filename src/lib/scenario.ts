import { z } from "zod";
import { appConfig } from "@/config/app";
import { HORIZON_DAYS } from "@/sim/interventions";
import type { RunConfig } from "@/sim/types";

export const SHARE_PREFIX = "DF1";
export const CURRENT_VERSION = 2;
const STORAGE_KEY = "dollar-flu.scenarios";
const MAX_SHARE_CODE_LENGTH = 1_000_000;

type SharePayload = Record<string, unknown>;

/** Brings a payload at version N to version N + 1. Add an entry when CURRENT_VERSION rises. */
export const MIGRATIONS: Record<number, (payload: SharePayload) => SharePayload> = {
  // v2 only adds the optional app tag: every v1 payload is already valid.
  1: (payload) => payload,
};

export class ShareCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShareCodeError";
  }
}

export function migrateSharePayload(
  payload: SharePayload,
  targetVersion: number = CURRENT_VERSION,
  migrations: Record<number, (payload: SharePayload) => SharePayload> = MIGRATIONS,
): SharePayload {
  const version = payload.v;
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new ShareCodeError("Invalid or corrupt share code: missing schema version");
  }
  if (version > targetVersion) {
    throw new ShareCodeError(
      `This share code is from a newer version of the terminal (code ${version}). Update the terminal and try again.`,
    );
  }
  let migrated = payload;
  for (let from = version; from < targetVersion; from += 1) {
    const migrate = migrations[from];
    if (!migrate) {
      throw new ShareCodeError(
        `This share code cannot be read by this terminal (code ${from}). Ask the sender for a fresh code.`,
      );
    }
    migrated = migrate(migrated);
  }
  return { ...migrated, v: targetVersion };
}

function parseScenario(payload: SharePayload): Scenario {
  const result = ScenarioSchema.safeParse(payload);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
  throw new ShareCodeError(
    `Invalid share code payload: ${where}${issue?.message ?? "unknown error"}`,
  );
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
    "mandatoryVax",
    "darkZone",
    "utilityRepair",
    "utilityRequisition",
    "mutualAid",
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
  "federalize-the-guard",
  "contract-the-line",
  "renew-the-contract",
  "lmb-runs-the-block",
  "order-mandatory-vax",
  "hold-the-cordon",
  "guard-the-cordon",
  "widen-the-cordon",
  "withdraw-the-line",
  "requisition-the-morgue",
  "seal-the-morgue",
  "open-the-morgue",
  "expedite-burials",
  "schools-as-wards",
  "close-the-schools",
  "hold-the-memorial",
  "requisition-the-gym",
  "recognise-the-union",
  "requisition-the-transit",
  "pay-the-morgue-staff",
  "replace-the-morgue-staff",
  "protect-the-nurse",
  "name-the-nurse",
  "close-the-market",
  "guard-the-market",
  "comply-with-the-court",
  "defy-the-court",
  "appeal-the-ruling",
  "ignore-the-ruling",
  "brief-the-press",
  "restrict-the-press",
  "embargo-the-count",
  "publish-the-count",
  "take-in-the-family",
  "seal-the-building",
  "test-the-block",
  "guard-the-block",
  "sign-the-compact",
  "open-hotel-wards",
  "fund-the-clinics",
  "shelter-the-unsheltered",
  "press-the-mint",
  "suspend-the-rent",
  "amnesty-the-checkpoints",
  "share-the-doses",
  "deputise-the-pharmacists",
  "restore-the-water",
  "open-the-emergency-courts",
  "recall-the-guard",
  "publish-the-ward-list",
  "declare-dark-zone",
  "send-supplies",
  "pull-people-out",
  "tighten-the-seal",
  "look-away",
  "dispatch-the-crews",
  "requisition-the-generators",
  "sign-the-mutual-aid",
  "publish-the-weekly-count",
  "hold-the-weekly-count",
  "renew-the-morgue-contract",
  "take-the-trailers",
  "open-the-docket",
  "seal-the-docket",
  "keep-the-crews",
  "pull-the-crews",
  "keep-the-ward",
  "consolidate-the-ward",
  "open-the-exits",
  "hold-the-exits",
  "mandate-the-booster",
  "end-the-campaign",
  "end-the-emergency",
  "extend-the-emergency",
]);

const ScriptedBeatSchema = z.object({
  id: z.string(),
  day: z.number().int().min(0).max(HORIZON_DAYS, { message: "Day must not exceed the horizon" }),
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
  const trimmed = code.trim();
  if (trimmed.length > MAX_SHARE_CODE_LENGTH) {
    throw new ShareCodeError("Share code is too long");
  }
  const parts = trimmed.split(".");
  if (parts.length !== 2 || parts[0] !== SHARE_PREFIX || !parts[1]) {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(parts[1]));
  } catch {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ShareCodeError("Invalid or corrupt share code");
  }
  return parseScenario(migrateSharePayload(parsed as SharePayload));
}

function storageOrDefault(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function listScenarios(storage?: Storage): Scenario[] {
  const scenarios: Scenario[] = [];
  for (const entry of readEntries(storage)) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
    try {
      scenarios.push(parseScenario(migrateSharePayload(entry as SharePayload)));
    } catch {
      // Skip entries from a newer app version or with corrupt data.
    }
  }
  return scenarios;
}

/** Raw stored entries, readable or not: a newer version's entry must survive a save. */
function readEntries(storage?: Storage): unknown[] {
  const store = storageOrDefault(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeEntries(entries: unknown[], storage?: Storage): void {
  const store = storageOrDefault(storage);
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    return;
  }
}

/** The name of a stored entry, if it has one, without trusting its shape. */
function storedName(entry: unknown): string | null {
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
  const name = (entry as { name?: unknown }).name;
  return typeof name === "string" ? name : null;
}

export function saveScenario(scenario: Scenario, storage?: Storage): void {
  // Rewrite the raw list, not the readable projection: entries from a newer
  // app version are unreadable here but must not be deleted by a save.
  const rest = readEntries(storage).filter((entry) => storedName(entry) !== scenario.name);
  writeEntries([scenario, ...rest], storage);
}

export function deleteScenario(name: string, storage?: Storage): void {
  const rest = readEntries(storage).filter((entry) => storedName(entry) !== name);
  writeEntries(rest, storage);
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
