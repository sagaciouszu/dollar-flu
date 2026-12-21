import { type MarkName, SHDMark } from "@/components/shd/marks";
import { Concept, ConceptRow, Surface } from "../lab";

const SET: Array<{ name: MarkName; where: string }> = [
  { name: "shd", where: "the mast, the system's own signature" },
  { name: "file", where: "a transmission, an open dossier, a queue row that is a read" },
  { name: "order", where: "an order row, an issued directive, a decision file" },
  { name: "return", where: "a scheduled return, a promise come due" },
  { name: "promise", where: "the ledger, a kept obligation" },
  { name: "zone", where: "the cordon, a precluded promise, a lost gate" },
  { name: "trust", where: "legitimacy readings, the trust instrument" },
  { name: "strain", where: "strain, fatigue, adherence" },
  { name: "beds", where: "ward load, capacity, the hospital ladder" },
  { name: "deaths", where: "death counts, the verdict's cost" },
  { name: "cash", where: "the money route, bank measures" },
  { name: "vaccine", where: "the vaccine arc, doses" },
  { name: "patch", where: "a borough, a map selection" },
  { name: "watch", where: "the clock, a due item, a sealed return" },
  { name: "wire", where: "the day wire, a transmission tone" },
  { name: "briefing", where: "the field briefing, a slip" },
  { name: "verdict", where: "the run verdict, a rank" },
  { name: "archive", where: "the codex, a chapter" },
];

function Line({ variant }: { variant: "words" | "marks" | "marks-only" }) {
  const items = [
    { mark: "file" as const, word: "Queue", count: "5", detail: "on file · oldest 21H" },
    { mark: "promise" as const, word: "Promises", count: "3", detail: "next D037" },
    { mark: "archive" as const, word: "Archive", count: "61", detail: "filed" },
  ];
  return (
    <nav aria-label={`Desk, ${variant}`} className="q-lines">
      {items.map((item) => (
        <button
          key={item.word}
          type="button"
          className="q-line"
          aria-label={
            variant === "words" ? undefined : `${item.word}, ${item.count}, ${item.detail}`
          }
        >
          {variant !== "words" && <SHDMark name={item.mark} size={12} className="self-center" />}{" "}
          {variant === "marks-only" ? null : <>{item.word} </>}
          <b>{item.count}</b>
          {variant === "words" && <> {item.detail}</>}
          {variant === "marks" && <span className="hud-meta hud-meta-sub"> {item.detail}</span>}
        </button>
      ))}
    </nav>
  );
}

export function GlyphBoard() {
  return (
    <Surface
      id="glyphs"
      n="00"
      title="The glyph language"
      decides="Which marks the desk speaks, and where a mark may replace a word. One rule from the direction: a mark carries meaning, never decoration; the accessible name keeps the word."
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 border border-border/70 p-3 md:grid-cols-3">
        {SET.map((entry) => (
          <div key={entry.name} className="flex min-w-0 items-center gap-2">
            <SHDMark name={entry.name} size={18} className="text-primary" />
            <div className="flex min-w-0 flex-col">
              <span className="hud-meta">{entry.name.toUpperCase()}</span>
              <span className="truncate text-xs text-muted-foreground">{entry.where}</span>
            </div>
          </div>
        ))}
      </div>
      <ConceptRow>
        <Concept
          id="glyphs-a"
          label="CONCEPT A"
          name="Words"
          status="keep"
          wins="A new player reads the desk line without a key: Queue, Promises, Archive, and what each count means."
          loses="Six words in the quietest line on the board; the line grows with every detail and wraps at 320."
          verdict="Keep for the first run and the phone, where the words are the legend."
        >
          <Line variant="words" />
        </Concept>
        <Concept
          id="glyphs-b"
          label="CONCEPT B"
          name="Mark and count"
          status="park"
          wins="The mark carries the kind and the count carries the amount; the detail stays as a muted tail. It is denser than the words and still readable without a key once the mark is learned."
          loses="A mark must be learned once; a screen reader still needs the full name (kept as aria-label). It is a small HUD change with a first-run cost."
          verdict="Parked as a product call. If taken: marks for returning players, words for the first run, one setting to choose."
        >
          <Line variant="marks" />
        </Concept>
      </ConceptRow>
      <Concept
        id="glyphs-c"
        label="CONCEPT C"
        name="Marks only"
        status="drop"
        wide
        wins="The most SHD the desk line can look: three glyphs and three counts, no words at all."
        loses="Three unknown marks on the quietest line is a puzzle, not an interface; the counts lose their units. The direction's own test fails: the icon reads slower than the word."
        verdict="Dropped. The mark replaces a word only after the word has been learned somewhere else - the desk line is not that place."
      >
        <Line variant="marks-only" />
      </Concept>
    </Surface>
  );
}
