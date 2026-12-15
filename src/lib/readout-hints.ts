/** Plain-language explanations shared by every status readout. */
export const HINTS = {
  condition:
    "What state the run is in: stable, strained, critical, failing soon or collapsed. It watches beds, trust, strain and cash, and counts the days until the next limit is crossed.",
  beds: "How full the hospitals are. Over 100% means care is overwhelmed and more people die. Under 80% leaves room to absorb a surge.",
  trust:
    "How much people trust the agency. Low trust means fewer people follow orders: closures work less, and vaccination and isolation are refused more. Government trust governs closures; public-health trust governs medical measures. The lower one limits you.",
  strain:
    "The social cost of restrictions. The longer and harsher they run, the higher it climbs: protests, court challenges and people ignoring orders follow.",
  cash: "Why cash is on the board: the release came through money, and a growing outbreak contaminates it. Deaths, fear and bank runs move more cash, and more cash means more infection. A bank holiday or a deposit guarantee calms it.",
  unrest:
    "How close the streets are to open unrest. It rises with strain, low trust and heavy caseloads. Troops suppress it while deployed, but the strain and distrust they create keep raising the underlying pressure.",
  trend: "Which way hospital use is moving since the last day.",
  directives:
    "Every measure in force right now, how long it has run and what it is doing. Temporary measures can be renewed or lifted in Controls; standing orders are permanent.",
  queue:
    "Transmissions waiting to be read. Opening one files it; the log keeps every event either way.",
  promise:
    "Obligations a delivered follow-up opened, each with an owner and a deadline. A promise is settled or renegotiated, never re-delivered.",
} as const;
