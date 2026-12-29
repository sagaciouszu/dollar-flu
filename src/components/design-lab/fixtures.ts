import type { DirectiveId, EventSeverity } from "@/sim/types";

/** The three real orders the morgue file offers, in the order the desk shows them. */
export const MORGUE_ORDERS: DirectiveId[] = [
  "requisition-the-morgue",
  "pay-the-morgue-staff",
  "replace-the-morgue-staff",
];

/** The archive's real size, counted from src/sim/model/archive at HEAD: 207 entries, 32 in the Dark Zone chapter. */
export const ARCHIVE_TOTAL = 207;
export const DARK_ZONE_ENTRIES = 32;

/** A fixed desk snapshot, taken from a canon run at D037 so every board reads the same numbers. */
export const DESK = {
  day: 37,
  hour: 9,
  horizon: 365,
  rt: 2.14,
  active: 20842,
  wardLoad: 0.63,
  hospitalLoadStaffed: 0.81,
  deaths: 1204,
  trustGovernment: 0.28,
  trustPublicHealth: 0.45,
  strain: 34,
  condition: "STRAINED",
  nextHorizon: 41,
} as const;

export interface QueueFixture {
  key: string;
  title: string;
  severity: EventSeverity;
  patch: string;
  day: number;
  ageHours: number;
  window: string;
  state: string;
  orders: boolean;
  due?: boolean;
}

/** The queue at D037: one decision, two reads, one return due. */
export const QUEUE: QueueFixture[] = [
  {
    key: "q-morgue",
    title: "The morgue is keeping two books",
    severity: "warning",
    patch: "BK",
    day: 37,
    ageHours: 6,
    window: "2D LEFT",
    state: "UNREAD",
    orders: true,
  },
  {
    key: "q-mayor",
    title: "The mayor's office wants a number it can say",
    severity: "danger",
    patch: "MN",
    day: 37,
    ageHours: 4,
    window: "1D LEFT",
    state: "UNREAD",
    orders: true,
  },
  {
    key: "q-navy",
    title: "A sealed shipment at the Navy Yard",
    severity: "info",
    patch: "BK",
    day: 36,
    ageHours: 21,
    window: "NO WINDOW",
    state: "READ",
    orders: false,
  },
  {
    key: "q-lab",
    title: "Return: the lab's second read",
    severity: "info",
    patch: "SHD",
    day: 37,
    ageHours: 0,
    window: "DUE",
    state: "DUE",
    orders: false,
    due: true,
  },
];

/** One open file, in the desk's document anatomy. */
export const FILE = {
  title: "The morgue is keeping two books",
  severity: "warning" as EventSeverity,
  attribution: "DOHMH situation unit",
  patch: "US-NY-NYC-BK",
  patchName: "Brooklyn",
  day: 37,
  hour: 9,
  control: "SHD-41820",
  stats: [
    { label: "INTAKE BOOK", value: "47" },
    { label: "BED BOARD", value: "60" },
    { label: "VARIANCE", value: "13" },
  ],
  body: "Bellevue reports forty-seven decedents in the intake book and sixty on the bed board. The thirteen in between are not a rounding error.\n\nThe night lead says the board is right. The book is written by hand, twice, by people who have not slept. A physical count is the only way to know which number the city should publish, and publishing the wrong one costs more than a day of quiet.",
  lore: "The dead are counted by the living, and the living are tired.",
};

/** The wire at D037, newest last, with the day's deltas. */
export const WIRE = {
  tally: [
    ["BEATS", "4"],
    ["ORDERS", "1"],
    ["RETURNS", "2"],
    ["PROMISES", "3"],
    ["OPEN", "5"],
  ] as const,
  deltas: [
    ["ACTIVE (NET)", "+318", "→ 20.8k"],
    ["HOSPITALIZED", "+41", ""],
    ["DEATHS", "+12", ""],
  ] as const,
  rows: [
    {
      stamp: "D037 06:00",
      text: "INCOMING · THE MORGUE IS KEEPING TWO BOOKS · BK",
      tone: "text-warning",
    },
    { stamp: "D037 07:00", text: "ORDER ISSUED · ISOLATE THE CONFIRMED SICK · BK", tone: "" },
    {
      stamp: "D037 08:00",
      text: "PROMISE OPENED · THE LAB'S SECOND READ · D037",
      tone: "text-info",
    },
    { stamp: "D037 09:00", text: "RETURN DUE · THE LAB'S SECOND READ", tone: "text-success" },
  ],
};

/** The promise ledger at D037, owed and hypothetical kept apart. */
export const PROMISES = {
  owed: [
    { title: "The lab's second read", owner: "City Emergency LAB", due: 37, state: "DUE" },
    { title: "The morgue audit", owner: "DOHMH", due: 41, state: "OPEN" },
    { title: "A bed count you can publish", owner: "City Emergency DESK", due: 44, state: "OPEN" },
  ],
  ifYouSign: [
    { title: "The city coroner's objection", owner: "DOHMH", due: 39 },
    { title: "A second count, unsupervised", owner: "Bellevue", due: 40 },
  ],
  precluded: [{ title: "A quiet handover", by: "Requisition the morgue", day: 37 }],
};

/** The verdict of a finished run, for the after-action concepts. */
export const VERDICT = {
  rank: "B",
  day: 365,
  reason: "HORIZON",
  preset: "Canon",
  seed: "42",
  paid: [
    { place: "Brooklyn", dead: 412 },
    { place: "Manhattan", dead: 388 },
    { place: "Queens", dead: 211 },
  ],
  dimensions: [
    { label: "LIVES", grade: "A-", note: "1.2M dead against a 5.4B projection" },
    { label: "CONTAINMENT", grade: "C", note: "Rt never held under 1 for a month" },
    { label: "LEGITIMACY", grade: "D", note: "Trust ended at 8%" },
    { label: "READINESS", grade: "B", note: "Two promises kept, one precluded" },
  ],
  weakest: "LEGITIMACY",
  coaching: "Address the city before the next lockdown, not after it.",
  ledger: [
    { order: "Isolate the confirmed sick", outcome: "Rt -0.18 · trust -4%", when: "7D" },
    { order: "Order lockdown", outcome: "Rt -0.31 · trust -15% · strain +22", when: "7D" },
    { order: "Deploy the Guard", outcome: "Rt -0.04 · unrest +0.11", when: "7D" },
  ],
  recent: [
    { rank: "B", reason: "HORIZON", day: 365, preset: "Canon" },
    { rank: "C", reason: "COLLAPSED", day: 231, preset: "Canon" },
    { rank: "A", reason: "CONTAINED", day: 208, preset: "Smallpox" },
  ],
};
