import { AMBIENT_EVENTS } from "@/sim/events/ambient";
import { DECISION_EVENTS } from "@/sim/events/decisions";
import { MIRROR_EVENTS } from "@/sim/events/mirror";
import { SPINE_EVENTS } from "@/sim/events/spine";
import { UTILITY_EVENTS } from "@/sim/events/utilities";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import { createCast, fillCastNames } from "@/sim/model/cast";
import { lintDocument } from "@/sim/model/documents";

const events = [
  ...AMBIENT_EVENTS,
  ...DECISION_EVENTS,
  ...MIRROR_EVENTS,
  ...SPINE_EVENTS,
  ...UTILITY_EVENTS,
];
const CAST = createCast(20251215);

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);

const LABELS = /^(Analyst assessment|Recommendation|Trade-off|Confidence):/;
const UNSLOP = [
  /\u2014/,
  /\u2013/,
  /\bnot just\b/i,
  /\bserves as\b/i,
  /\bstands as\b/i,
  /\bit is important to note\b/i,
  /\bhighlighting\b/i,
  /\bensuring\b/i,
  /\bcrucial\b/i,
  /\bdelve\b/i,
  /\bunderscore\b/i,
  /\blandscape\b/i,
  /\btestament\b/i,
  /\bvibrant\b/i,
];
const ABSTRACT = /^(legitimacy|confidence|strain|uptake|compliance|resilience|posture)\b/i;
const CONCRETE =
  /\b(people|person|man|woman|child|children|street|block|ward|hospital|bed|beds|staff|nurse|doctor|guard|queue|count|cases?|dead|deaths?|doses?|cash|notes?|bank|school|clinic|morgue|desk|officer|officers|family|families|truck|trailer|water|food|line|precinct|borough|city|country|countries|day|days|week|month|year|percent|number|police|court|judge|driver|worker|workers|patient|patients)\b|\d/i;
const INTERFACE_ALIASES: [RegExp, string][] = [
  [/\bpublic confidence\b/i, "trust"],
  [/\bapproval rating\b/i, "trust"],
  [/\bsentiment\b/i, "trust"],
  [/\bbed capacity\b/i, "capacity"],
];

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const failures: string[] = [];
const fail = (e: string, rule: number, why: string) =>
  failures.push(e + " [rule " + rule + "] " + why);

for (const event of events) {
  const body = event.body ?? "";
  const voice = event.voice ?? "analyst";
  const attribution = event.attribution ?? "";

  if (LABELS.test(body)) fail(event.id, 1, "opens with a label");

  if (voice === "isac") {
    if (words(body) > 30) fail(event.id, 3, "isac body over 30 words");
    if (/\b(I|we|our)\b/.test(body)) fail(event.id, 3, "isac first person");
    if (/'|\b(please|sorry|maybe)\b/i.test(body)) fail(event.id, 3, "isac contraction or hedge");
  }
  if (voice === "human") {
    if (words(body) > 200) fail(event.id, 4, "human body over 200 words");
    if (
      /\b(Analyst assessment|Recommendation:|Confidence:|Unknown:|The model|per capita)\b/i.test(
        body,
      )
    )
      fail(event.id, 2, "analyst language in a human mouth");
  }
  if (voice === "analyst") {
    if (words(body) > 300) fail(event.id, 5, "analyst body over 300 words");
    if (/\b(I|my|me)\b/.test(body)) fail(event.id, 2, "analyst first person");
  }
  if (event.document) {
    if (voice !== "human") fail(event.id, 11, "document outside the human register");
    for (const error of lintDocument(event.document, body)) fail(event.id, 11, error);
    if (!event.castVoice) fail(event.id, 11, "document without a cast author");
    for (const error of lintDocument(event.document, fillCastNames(body, CAST)))
      fail(event.id, 11, "resolved " + error);
  }

  const first = sentences(body)[0] ?? "";
  if (
    attribution &&
    normal(first).length > 8 &&
    (normal(first).includes(normal(attribution)) || normal(attribution).includes(normal(first)))
  ) {
    fail(event.id, 6, "first line repeats the attribution");
  }

  for (const re of UNSLOP) if (re.test(body)) fail(event.id, 7, "unslop marker " + String(re));

  for (const sentence of sentences(body)) {
    if (ABSTRACT.test(sentence) && !CONCRETE.test(sentence))
      fail(event.id, 8, "abstract subject: " + sentence.slice(0, 60));
  }

  if (event.lore && words(event.lore) > 40) fail(event.id, 9, "lore over 40 words");

  for (const [re, name] of INTERFACE_ALIASES)
    if (re.test(body)) fail(event.id, 10, "renames " + name);
}

it("every event body declares a register and follows it", () => {
  expect(failures).toEqual([]);
});

it("archive titles name their entry instead of a register label", () => {
  const labelled = ARCHIVE_ENTRIES.filter((entry) =>
    /^(Analyst assessment|Recommendation|Trade-off|Confidence|Unknown)\b/.test(entry.title),
  ).map((entry) => entry.id + ": " + entry.title);
  expect(labelled).toEqual([]);
});
