/**
 * Margin notes on archive entries, kept on this device across runs. Like the
 * unlock set, this module is the only place that touches the store; the card
 * reads and writes through it. The value is versioned and corrupt-safe: an
 * unreadable or older store reads empty rather than throwing.
 */
const KEY = "dollar-flu:archive-notes";
const VERSION = 1;

export type ArchiveNotes = Readonly<Record<string, string>>;

function isNotes(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((note) => typeof note === "string")
  );
}

/** Everything noted in earlier runs. A corrupt or unavailable store reads empty. */
export function loadArchiveNotes(): ArchiveNotes {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const { version, notes } = parsed as { version?: unknown; notes?: unknown };
    if (version !== VERSION || !isNotes(notes)) return {};
    return notes;
  } catch {
    return {};
  }
}

/** File one note (a blank removes it) and return the whole set. Failures are silent. */
export function saveArchiveNote(id: string, note: string): ArchiveNotes {
  const notes = { ...loadArchiveNotes() };
  const trimmed = note.trim();
  if (trimmed) notes[id] = trimmed;
  else delete notes[id];
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ version: VERSION, notes }));
    } catch {
      // Private mode or quota: the note stays in the component's state.
    }
  }
  return notes;
}
