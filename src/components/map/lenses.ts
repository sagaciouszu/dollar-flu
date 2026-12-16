import { unrestOf } from "@/lib/unrest";
import { prevalenceColor, type RampId, rampColor } from "./colors";

/**
 * The map lenses: one at a time, each repainting the same choropleth from
 * state the run already holds. No lens derives its own data - infection is
 * the active share, capacity is hospital load, compliance is trust, and
 * vaccine coverage is the WORLD recovered share.
 */
export type MapLens = "infection" | "capacity" | "compliance" | "vaccine" | "unrest";

export interface MapLensStop {
  label: string;
  value: number;
}

export interface MapLensDef {
  id: MapLens;
  /** Tab text. */
  label: string;
  /** Legend title: what the fill means. */
  title: string;
  /** Legend stops, low to high. */
  stops: ReadonlyArray<MapLensStop>;
  /** Value from which a patch is critical: the map adds a ring, the legend keys it. */
  criticalAt?: number;
  /** The critical threshold as the legend writes it, with its unit. */
  criticalLabel?: string;
}

export const MAP_LENSES: ReadonlyArray<MapLensDef> = [
  {
    id: "infection",
    label: "INFECTION",
    title: "Active per 100k",
    stops: [
      { label: "0", value: 0 },
      { label: "10", value: 10 },
      { label: "100", value: 100 },
      { label: "1k", value: 1_000 },
      { label: "5k", value: 5_000 },
      { label: "10k+", value: 10_000 },
    ],
    criticalAt: 5_000,
    criticalLabel: "5k/100k",
  },
  {
    id: "capacity",
    label: "CAPACITY",
    title: "Hospital load",
    stops: [
      { label: "0%", value: 0 },
      { label: "50%", value: 0.5 },
      { label: "100%", value: 1 },
      { label: "150%+", value: 1.5 },
    ],
    criticalAt: 1,
    criticalLabel: "100%",
  },
  {
    id: "compliance",
    label: "TRUST",
    title: "Government trust",
    stops: [
      { label: "0%", value: 0 },
      { label: "50%", value: 0.5 },
      { label: "100%", value: 1 },
    ],
  },
  {
    id: "unrest",
    label: "UNREST",
    title: "Unrest",
    stops: [
      { label: "calm", value: 0 },
      { label: "watch", value: 0.35 },
      { label: "protest", value: 0.55 },
      { label: "riot", value: 0.75 },
    ],
    criticalAt: 0.55,
    criticalLabel: "protest",
  },
  {
    id: "vaccine",
    label: "IMMUNITY",
    title: "Immune share",
    stops: [
      { label: "0%", value: 0 },
      { label: "50%", value: 0.5 },
      { label: "100%", value: 1 },
    ],
  },
];

export function lensDef(lens: MapLens): MapLensDef {
  return MAP_LENSES.find((entry) => entry.id === lens) ?? MAP_LENSES[0];
}

export interface LensInput {
  active: number;
  hospitalized: number;
  /** Beds available to the region (surge-adjusted capacity per 100k x population). */
  capacity: number;
  population: number;
  /** Government trust 0-1, the adherence proxy. */
  trust: number;
  /** WORLD recovered share 0-1. */
  recoveredShare: number;
  /** Social strain 0-100+, for the civil-order lens. */
  strain?: number;
  /** Guard deployment stands, for the civil-order lens. */
  militarized?: boolean;
  /** Recent unrest-linked transmissions in the region. */
  recentEvents?: number;
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** The raw value one lens paints for a region. */
export function lensValue(lens: MapLens, input: LensInput): number {
  switch (lens) {
    case "infection":
      return input.population > 0 ? (input.active / input.population) * 1e5 : 0;
    case "capacity":
      return input.capacity > 0 ? input.hospitalized / input.capacity : 0;
    case "compliance":
      return clamp01(input.trust);
    case "vaccine":
      return clamp01(input.recoveredShare);
    case "unrest":
      return unrestOf({
        strain: input.strain ?? 0,
        trustGovernment: input.trust,
        activeShare: input.population > 0 ? input.active / input.population : 0,
        recentEvents: input.recentEvents ?? 0,
        militarized: input.militarized ?? false,
      }).score;
  }
}

/** One hue per lens meaning; orange belongs to infection alone. */
const LENS_RAMP: Record<MapLens, RampId> = {
  infection: "amber",
  capacity: "red",
  compliance: "teal",
  vaccine: "green",
  unrest: "yellow",
};

/** The fill for one lens value: prevalence keeps its log ramp, the rest are linear. */
export function lensColor(lens: MapLens, value: number): string {
  const ramp = LENS_RAMP[lens];
  if (lens === "infection") return prevalenceColor(value);
  if (lens === "capacity") return rampColor(value / 1.5, ramp);
  return rampColor(value, ramp);
}
