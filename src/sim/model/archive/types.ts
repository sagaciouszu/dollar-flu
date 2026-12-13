export type ChapterId =
  | "01-bank-notes"
  | "02-seal"
  | "03-dark-zone"
  | "04-collapse"
  | "05-response"
  | "06-aftermath";

export interface Chapter {
  id: ChapterId;
  order: number;
  title: string;
  summary: string;
}

export type ArchiveProvenance = "canon" | "wiki" | "inference" | "research" | "placeholder";

export type ArchiveRegister = "isac" | "analyst" | "human";

export type ArchiveSubjectKind = "agency" | "faction" | "person" | "strain" | "place";

export interface ArchiveSubject {
  kind: ArchiveSubjectKind;
  id: string;
}

export interface ArchiveUnlocks {
  eventIds?: string[];
  measureKinds?: string[];
  presetIds?: string[];
}

export interface ArchiveEntry {
  id: string;
  chapter: ChapterId;
  title: string;
  body: string;
  register: ArchiveRegister;
  provenance: ArchiveProvenance;
  sources: string[];
  subject: ArchiveSubject;
  unlocks: ArchiveUnlocks;
  related?: string[];
  flavour?: boolean;
  timelineOrder?: number;
}

export const DOSSIER = "docs/research/pandemic-measures/00-green-poison.md";

export const CHAPTERS: Chapter[] = [
  {
    id: "01-bank-notes",
    order: 1,
    title: "Bank Notes",
    summary:
      "Black Friday, contaminated currency, and the engineered virus carried through Manhattan retail before anyone had a name for it.",
  },
  {
    id: "02-seal",
    order: 2,
    title: "The Seal",
    summary:
      "A seven-day incubation exports cases worldwide while New York is barricaded, its hospitals overwhelmed and its perimeter closed.",
  },
  {
    id: "03-dark-zone",
    order: 3,
    title: "The Dark Zone",
    summary:
      "Directive 51, a rolling blackout and the JTF withdrawal that leaves Midtown a sealed sick zone policed at its edges.",
  },
  {
    id: "04-collapse",
    order: 4,
    title: "Collapse",
    summary:
      "Death counts outrun every ledger, declarations arrive late, and command continuity becomes an open question.",
  },
  {
    id: "05-response",
    order: 5,
    title: "Response",
    summary:
      "The stockpile vaccine fails against the chimera; a candidate vaccine is tested while production races the outbreak.",
  },
  {
    id: "06-aftermath",
    order: 6,
    title: "Aftermath",
    summary:
      "Transmission falters without explanation, legitimacy frays, and the long war continues with the central questions still open.",
  },
];
