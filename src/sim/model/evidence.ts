export type Provenance = "canon" | "research" | "placeholder";
export type Confidence = "high" | "medium" | "low";

export interface EvidenceRef {
  provenance: Provenance;
  confidence: Confidence;
  source: string;
  note?: string;
}
