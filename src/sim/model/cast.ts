import { draw } from "@/sim/rng";

export const CAST_VOICE_IDS = [
  "firefighter",
  "paramedic",
  "patrol-officer",
  "street",
  "bodega-owner",
  "volunteer",
  "conspiracy-poster",
  "jtf-officer",
  "hospital-administrator",
  "er-nurse",
  "morgue-technician",
  "security-guard",
  "transit-worker",
  "utility-worker",
  "sanitation-worker",
  "teacher",
  "chaplain",
  "journalist",
  "radio-host",
  "court-clerk",
  "union-representative",
  "banker",
  "pharmacist",
  "shd-liaison",
] as const;

export type CastVoiceId = (typeof CAST_VOICE_IDS)[number];

export const CAST_SOURCE_GROUPS = [
  "SHD",
  "CERA",
  "JTF",
  "DCD",
  "hospital",
  "press",
  "civilian",
  "street",
  "utility",
  "transit",
  "faith",
  "court",
  "finance",
] as const;

export type CastSourceGroup = (typeof CAST_SOURCE_GROUPS)[number];

export const DICTION_PROFILE_KEYS = [
  "command",
  "triage",
  "radio-procedure",
  "guarded-street",
  "transactional",
  "earnest-lists",
  "conspiratorial",
  "formal-procedure",
  "memorandum",
  "clinical-terse",
  "flat-count",
  "post-log",
  "operational",
  "technical-crew",
  "dry-blunt",
  "parental",
  "liturgical",
  "attributed",
  "spoken-warm",
  "legal-record",
  "combative",
  "numeric-careful",
  "precise-calm",
  "compressed-field",
] as const;

export type DictionProfileKey = (typeof DICTION_PROFILE_KEYS)[number];

export type CastNameShape =
  | "full"
  | "rank-surname"
  | "first-only"
  | "surname"
  | "handle"
  | "screen"
  | "honorific-surname"
  | "full-title";

export interface CastVoice {
  id: CastVoiceId;
  job: string;
  group: CastSourceGroup;
  diction: DictionProfileKey;
  nameShape: CastNameShape;
  rank?: string;
  honorific?: string;
  title?: string;
}

export interface CastName {
  given: string;
  family: string;
  display: string;
}

export interface CastDeath {
  day: number;
  cause: string;
}

export interface CastDeathDecl {
  voice: CastVoiceId;
  cause: string;
}

export interface CastMember {
  id: CastVoiceId;
  name: CastName;
  death?: CastDeath;
}

export interface Cast {
  seed: number;
  members: readonly CastMember[];
}

export const CAST_VOICES: readonly CastVoice[] = [
  {
    id: "firefighter",
    job: "FDNY firefighter",
    group: "street",
    diction: "command",
    nameShape: "rank-surname",
    rank: "Capt.",
  },
  {
    id: "paramedic",
    job: "Paramedic",
    group: "hospital",
    diction: "triage",
    nameShape: "full",
  },
  {
    id: "patrol-officer",
    job: "NYPD patrol officer",
    group: "street",
    diction: "radio-procedure",
    nameShape: "rank-surname",
    rank: "P.O.",
  },
  {
    id: "street",
    job: "Street",
    group: "street",
    diction: "guarded-street",
    nameShape: "first-only",
  },
  {
    id: "bodega-owner",
    job: "Bodega owner",
    group: "civilian",
    diction: "transactional",
    nameShape: "full",
  },
  {
    id: "volunteer",
    job: "CERA volunteer",
    group: "CERA",
    diction: "earnest-lists",
    nameShape: "full",
  },
  {
    id: "conspiracy-poster",
    job: "Conspiracy poster",
    group: "civilian",
    diction: "conspiratorial",
    nameShape: "screen",
  },
  {
    id: "jtf-officer",
    job: "JTF officer",
    group: "JTF",
    diction: "formal-procedure",
    nameShape: "rank-surname",
    rank: "Lt.",
  },
  {
    id: "hospital-administrator",
    job: "Hospital administrator",
    group: "hospital",
    diction: "memorandum",
    nameShape: "full",
  },
  {
    id: "er-nurse",
    job: "ER nurse",
    group: "hospital",
    diction: "clinical-terse",
    nameShape: "full",
  },
  {
    id: "morgue-technician",
    job: "Morgue technician",
    group: "DCD",
    diction: "flat-count",
    nameShape: "surname",
  },
  {
    id: "security-guard",
    job: "Security guard",
    group: "hospital",
    diction: "post-log",
    nameShape: "rank-surname",
    rank: "Officer",
  },
  {
    id: "transit-worker",
    job: "Subway operator",
    group: "transit",
    diction: "operational",
    nameShape: "full",
  },
  {
    id: "utility-worker",
    job: "Con Edison splicer",
    group: "utility",
    diction: "technical-crew",
    nameShape: "full",
  },
  {
    id: "sanitation-worker",
    job: "Sanitation worker",
    group: "street",
    diction: "dry-blunt",
    nameShape: "full",
  },
  {
    id: "teacher",
    job: "Teacher",
    group: "civilian",
    diction: "parental",
    nameShape: "honorific-surname",
    honorific: "Ms.",
  },
  {
    id: "chaplain",
    job: "Chaplain",
    group: "faith",
    diction: "liturgical",
    nameShape: "honorific-surname",
    honorific: "Fr.",
  },
  {
    id: "journalist",
    job: "Journalist",
    group: "press",
    diction: "attributed",
    nameShape: "full",
  },
  {
    id: "radio-host",
    job: "Radio host",
    group: "press",
    diction: "spoken-warm",
    nameShape: "handle",
  },
  {
    id: "court-clerk",
    job: "Court clerk",
    group: "court",
    diction: "legal-record",
    nameShape: "honorific-surname",
    honorific: "Hon.",
  },
  {
    id: "union-representative",
    job: "Union representative",
    group: "civilian",
    diction: "combative",
    nameShape: "full-title",
    title: "Local 100",
  },
  {
    id: "banker",
    job: "Bank teller",
    group: "finance",
    diction: "numeric-careful",
    nameShape: "full-title",
    title: "Teller",
  },
  {
    id: "pharmacist",
    job: "Pharmacist",
    group: "hospital",
    diction: "precise-calm",
    nameShape: "full-title",
    title: "PharmD",
  },
  {
    id: "shd-liaison",
    job: "SHD field liaison",
    group: "SHD",
    diction: "compressed-field",
    nameShape: "full-title",
    title: "SHD",
  },
];

interface NameBank {
  given: readonly string[];
  family: readonly string[];
}

const NAME_BANKS: Record<CastSourceGroup, NameBank> = {
  SHD: {
    given: ["Mara", "Devin", "Iris", "Elias", "Noor", "Cal", "Tess", "Rowan"],
    family: ["Whitfield", "Vance", "Okonkwo", "Mercer", "Haddad", "Brody", "Keller", "Santos"],
  },
  CERA: {
    given: ["Elena", "Jonah", "Priya", "Marcus", "Dana", "Luis", "Abigail", "Theo"],
    family: ["Contreras", "Mercer", "Raman", "Whitaker", "Kowalski", "Reyes", "Hale", "Brennan"],
  },
  JTF: {
    given: ["Samuel", "Alicia", "Victor", "Grace", "Desmond", "Nina", "Aaron", "Camille"],
    family: ["Okonkwo", "Brandt", "Sullivan", "Park", "Ortiz", "Vasquez", "Coleman", "Feng"],
  },
  DCD: {
    given: ["Ruth", "Owen", "Hana", "Miguel", "Diane", "Caleb", "Sofia", "Nate"],
    family: ["Kwan", "Marsh", "Ito", "Alvarez", "Ferraro", "Boyd", "Nunez", "Hale"],
  },
  hospital: {
    given: ["Rosa", "Patrick", "Amara", "Ken", "Lena", "Omar", "Julia", "Vincent"],
    family: ["Ferrer", "Osei", "Bennett", "Chow", "Petrov", "Haddad", "Marsh", "Quinlan"],
  },
  press: {
    given: ["June", "Rafael", "Nora", "Ellis", "Tasha", "Gideon", "Mae", "Dorian"],
    family: ["Park", "Ibarra", "Feld", "Monroe", "Grant", "Sokol", "Chen", "Whitlock"],
  },
  civilian: {
    given: ["Hector", "Marla", "Darnell", "Esther", "Benny", "Yusuf", "Coretta", "Pavel"],
    family: ["Salas", "Kaminski", "Whitaker", "Rosen", "Alvarado", "Haddad", "Lane", "Novak"],
  },
  street: {
    given: ["Trey", "Imani", "Duke", "Marisol", "Andre", "Shawna", "Luis", "Keisha"],
    family: ["Ortiz", "Brennan", "Washington", "Reyes", "Kaminski", "Delgado", "Price", "Mendez"],
  },
  utility: {
    given: ["Manny", "Joan", "Terrence", "Ana", "Walt", "Simone", "Eddie", "Gloria"],
    family: ["Quinones", "Ferraro", "Boyd", "Delgado", "Novak", "Price", "Mendez", "Okafor"],
  },
  transit: {
    given: ["Pedro", "Denise", "Otis", "Mina", "Ray", "Yolanda", "Stan", "Carmen"],
    family: ["Mendez", "Okafor", "Brennan", "Park", "Alvarez", "Washington", "Kowalski", "Reyes"],
  },
  faith: {
    given: ["Vincent", "Leah", "Rashid", "Miriam", "Thomas", "Gloria", "David", "Ana"],
    family: ["Shea", "Lev", "Rashid", "Okonkwo", "Doyle", "Mendez", "Park", "Ferrer"],
  },
  court: {
    given: ["Eleanor", "Julius", "Maribel", "Harold", "Adrienne", "Owen", "Lucia", "Frank"],
    family: ["Vance", "Whitfield", "Ortiz", "Brennan", "Coleman", "Park", "Alvarez", "Sullivan"],
  },
  finance: {
    given: ["Wesley", "Camila", "Arthur", "Nadine", "Preston", "Ines", "Gordon", "Talia"],
    family: ["Mercer", "Santos", "Feld", "Okafor", "Grant", "Ibarra", "Chen", "Haddad"],
  },
};

const CAST_VOICE_BY_ID = new Map(CAST_VOICES.map((voice) => [voice.id, voice]));

export function castVoice(id: CastVoiceId): CastVoice {
  const voice = CAST_VOICE_BY_ID.get(id);
  if (!voice) throw new Error(`unknown cast voice: ${id}`);
  return voice;
}

function displayName(voice: CastVoice, given: string, family: string): string {
  switch (voice.nameShape) {
    case "rank-surname":
      return `${voice.rank ?? ""} ${family}`.trim();
    case "first-only":
      return given;
    case "surname":
      return family;
    case "handle":
      return `${given} "${family}"`;
    case "screen":
      return `${given}.${family}`.toLowerCase();
    case "honorific-surname":
      return `${voice.honorific ?? ""} ${family}`.trim();
    case "full-title":
      return `${given} ${family}, ${voice.title ?? ""}`.trim();
    default:
      return `${given} ${family}`;
  }
}

export function nameFor(seed: number, id: CastVoiceId, slot = 0): CastName {
  const voice = castVoice(id);
  const bank = NAME_BANKS[voice.group];
  const key = `${voice.group}/${id}`;
  const given = bank.given[Math.floor(draw(seed, `${key}/given`, 0, slot) * bank.given.length)];
  const family = bank.family[Math.floor(draw(seed, `${key}/family`, 0, slot) * bank.family.length)];
  return { given, family, display: displayName(voice, given, family) };
}

export function createCast(seed: number): Cast {
  const used = new Set<string>();
  const members = CAST_VOICES.map((voice): CastMember => {
    let slot = 0;
    let name = nameFor(seed, voice.id, slot);
    while (used.has(name.display)) {
      slot += 1;
      name = nameFor(seed, voice.id, slot);
    }
    used.add(name.display);
    return { id: voice.id, name };
  });
  return { seed, members };
}

export function castMember(cast: Cast, id: CastVoiceId): CastMember {
  const member = cast.members.find((entry) => entry.id === id);
  if (!member) throw new Error(`unknown cast member: ${id}`);
  return member;
}

export function livingCast(cast: Cast): readonly CastMember[] {
  return cast.members.filter((member) => member.death === undefined);
}

const CAST_TOKEN = /\{\{cast:([a-z-]+)\}\}/g;

export function fillCastNames(text: string, cast: Cast): string {
  return text.replace(
    CAST_TOKEN,
    (_token, id: string) => castMember(cast, id as CastVoiceId).name.display,
  );
}

export function killCastMember(cast: Cast, id: CastVoiceId, death: CastDeath): Cast {
  if (!Number.isInteger(death.day) || death.day < 0) {
    throw new Error(`death day must be a whole day: ${death.day}`);
  }
  const member = castMember(cast, id);
  if (member.death) return cast;
  return {
    ...cast,
    members: cast.members.map((entry) =>
      entry.id === id ? { ...entry, death: { day: death.day, cause: death.cause } } : entry,
    ),
  };
}
