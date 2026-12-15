import type { ReactNode } from "react";
import {
  Archive,
  Banknote,
  Bed,
  Clock,
  Flame,
  Gauge,
  Handshake,
  type LucideIcon,
  Skull,
  TrendingDown,
  TrendingUp,
  Users,
  Vaccine,
} from "@/components/shd/icons";
import { cn } from "@/lib/utils";

/**
 * The resource glyph vocabulary: one concept, one icon, one spoken name.
 * Every readout draws from here so the same pressure never gets two shapes,
 * and the text beside a glyph always carries the meaning on its own.
 */
export const RESOURCE_CONCEPTS = [
  "beds",
  "trust",
  "strain",
  "cash",
  "unrest",
  "deaths",
  "activeCases",
  "vaccine",
  "horizon",
  "rising",
  "falling",
  "archive",
] as const;

export type ResourceConcept = (typeof RESOURCE_CONCEPTS)[number];

export interface ResourceGlyphDef {
  icon: LucideIcon;
  /** Spoken name, for legends, tooltips and tests - never the only label. */
  name: string;
}

export const RESOURCE_GLYPHS: Record<ResourceConcept, ResourceGlyphDef> = {
  beds: { icon: Bed, name: "beds" },
  trust: { icon: Handshake, name: "trust" },
  strain: { icon: Gauge, name: "strain" },
  cash: { icon: Banknote, name: "cash" },
  unrest: { icon: Flame, name: "civil order" },
  deaths: { icon: Skull, name: "deaths" },
  activeCases: { icon: Users, name: "active cases" },
  vaccine: { icon: Vaccine, name: "vaccine" },
  horizon: { icon: Clock, name: "horizon" },
  rising: { icon: TrendingUp, name: "rising" },
  falling: { icon: TrendingDown, name: "falling" },
  archive: { icon: Archive, name: "archive" },
};

/** The 12px floor: a glyph never renders smaller than the meta type it sits beside. */
export const MIN_GLYPH_SIZE = 12;

export interface ResourceGlyphProps {
  concept: ResourceConcept;
  /** Rendered size in pixels; clamped to the 12px floor. */
  size?: number;
  className?: string;
}

/**
 * One decorative glyph for a concept. Always aria-hidden: the number and word
 * beside it carry the state, so a screen reader loses nothing.
 */
export function ResourceGlyph({ concept, size = MIN_GLYPH_SIZE, className }: ResourceGlyphProps) {
  const { icon: Icon, name } = RESOURCE_GLYPHS[concept];
  return (
    <Icon
      aria-hidden="true"
      focusable="false"
      data-glyph={concept}
      data-glyph-name={name}
      size={Math.max(MIN_GLYPH_SIZE, size)}
      className={cn("shrink-0", className)}
    />
  );
}

/** The spoken name of a concept, for a legend or an accessible description. */
export function glyphName(concept: ResourceConcept): string {
  return RESOURCE_GLYPHS[concept].name;
}

/**
 * Dossier stat labels that name a known pressure. Labels are authored prose in
 * the event content, so the match is by lower-case alias and unknown labels
 * simply keep their text with no glyph.
 */
export const STAT_LABEL_CONCEPTS: Record<string, ResourceConcept> = {
  active: "activeCases",
  "active nyc": "activeCases",
  "active us": "activeCases",
  "active world": "activeCases",
  "world active": "activeCases",
  cases: "activeCases",
  positive: "activeCases",
  beds: "beds",
  cots: "beds",
  hospitalized: "beds",
  "requested beds": "beds",
  staffable: "beds",
  deaths: "deaths",
  "us deaths": "deaths",
  trust: "trust",
  "gov trust": "trust",
  "ph trust": "trust",
  strain: "strain",
  "cash in circulation": "cash",
  "cash share": "cash",
  "civil order": "unrest",
  crowd: "unrest",
  doses: "vaccine",
};

/** The concept for a stat label, or null when the label is outside the vocabulary. */
export function statConcept(label: string): ResourceConcept | null {
  return STAT_LABEL_CONCEPTS[label.trim().toLowerCase()] ?? null;
}

/** A glyph as a ReactNode slot, so kit components stay icon-library agnostic. */
export function glyphSlot(concept: ResourceConcept, className?: string): ReactNode {
  return <ResourceGlyph concept={concept} className={className} />;
}
