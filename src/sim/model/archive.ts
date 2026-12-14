import { BANK_NOTES_ENTRIES } from "./archive/01-bank-notes";
import { SEAL_ENTRIES } from "./archive/02-seal";
import { DARK_ZONE_ENTRIES } from "./archive/03-dark-zone";
import { COLLAPSE_ENTRIES } from "./archive/04-collapse";
import { RESPONSE_ENTRIES } from "./archive/05-response";
import { AFTERMATH_ENTRIES } from "./archive/06-aftermath";
import type { ArchiveEntry, ChapterId } from "./archive/types";

export {
  type ArchiveEntry,
  type ArchiveProvenance,
  type ArchiveRegister,
  type ArchiveSubject,
  type ArchiveSubjectKind,
  type ArchiveUnlocks,
  CHAPTERS,
  type Chapter,
  type ChapterId,
  DOSSIER,
} from "./archive/types";

export const ARCHIVE_ENTRIES: ArchiveEntry[] = [
  ...BANK_NOTES_ENTRIES,
  ...SEAL_ENTRIES,
  ...DARK_ZONE_ENTRIES,
  ...COLLAPSE_ENTRIES,
  ...RESPONSE_ENTRIES,
  ...AFTERMATH_ENTRIES,
];

export const CHAPTER_UNLOCK_ENTRY: Record<ChapterId, string> = {
  "01-bank-notes": "BNK-ANL-001",
  "02-seal": "SEL-ANL-001",
  "03-dark-zone": "DRK-ANL-001",
  "04-collapse": "COL-ANL-001",
  "05-response": "RSP-ANL-001",
  "06-aftermath": "AFT-ANL-001",
};

const BY_ID = new Map(ARCHIVE_ENTRIES.map((entry) => [entry.id, entry]));

export function archiveById(id: string): ArchiveEntry | undefined {
  return BY_ID.get(id);
}
