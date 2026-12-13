import { DEFAULT_EVENTS, type EventDef } from "@/sim/events";
import type { RunConfig, ScriptedBeat, StoryId } from "@/sim/types";

export interface Story {
  id: StoryId;
  label: string;
  beats: EventDef[];
  suppress?: string[];
}

export const STORIES: Record<StoryId, Story> = {
  canon: {
    id: "canon",
    label: "Canon",
    suppress: [
      "us-first-cases",
      "pandemic-pheic",
      "pandemic-declared",
      "cash-pressure-run",
      "pandemic-global-vaccine",
      "nyc-hospitals-full",
    ],
    beats: [
      {
        id: "canon-ward-limit",
        archiveId: "GP-02-02",
        level: 2,
        patch: "US-NY-NYC-QN",
        poi: "Elmhurst Hospital",
        title: "The wards start refusing transfers",
        body: "Hospitals decline inter-facility transfers as beds and oxygen run short.",
        severity: "warning",
        atDay: 14,
        lore: "The transfer line went quiet this morning, which is worse than it being busy. Queens is refusing patients it would have taken last week, not out of cruelty but arithmetic: no beds, no oxygen, no nurses to spare. Every refusal is a decision made by a system instead of a person, and the system will not remember making it. We will.",
        topic: "Outbreak",
        chapter: "Chapter II: The Seal",
        actions: ["surge-beds"],
      },
      {
        id: "canon-shelter-order",
        archiveId: "GP-02-03",
        level: 2,
        patch: "US-NY-NYC-BX",
        poi: "Bronx armory shelter",
        title: "Shelters open for the quarantined",
        body: "The city opens armories and schools as isolation housing for people who cannot isolate at home.",
        severity: "info",
        atDay: 20,
        lore: "Isolation assumes a room of your own, and the city has just admitted how many people do not have one. The armories are warm and the cots are clean, and the families arriving are being asked to choose between a stranger's bunk and a household that will infect them. Do not call this a solution. It is a floor, and floors matter.",
        topic: "Home Front",
        chapter: "Chapter II: The Seal",
        actions: ["address-city-major"],
      },
      {
        id: "canon-first-cases",
        archiveId: "GP-02-01",
        level: 1,
        patch: "US-CA",
        title: "First cases outside New York",
        body: "California and Illinois confirm the same orthopox signature.",
        severity: "warning",
        atDay: 10,
        lore: "It moved while we were still arguing about what it was. California and Illinois now hold the same signature, which means the index was never the origin, only the first place loud enough to hear. Trace the travellers, then trace everyone they breathed on.",
        topic: "Spread",
        chapter: "Chapter II: The Seal",
        actions: ["suspend-intl-travel", "ground-domestic-travel"],
      },
      {
        id: "canon-pheic",
        archiveId: "GP-04-03",
        level: 0,
        patch: "WORLD",
        title: "WHO declares a PHEIC",
        body: "The emergency committee declares a public health emergency of international concern.",
        severity: "danger",
        atDay: 25,
        lore: "The committee has spoken: PHEIC. It is a lever for money and mandates, not a plan. The agency will be asked what it needs before the ink is dry, and the honest answer is everything: beds, doses, cash, and a fortnight we do not have.",
        topic: "Global",
        chapter: "Chapter IV: Collapse",
        actions: ["suspend-intl-travel"],
      },
      {
        id: "canon-bank-run",
        archiveId: "GP-01-02",
        level: 2,
        patch: "US-NY-NYC-MN",
        poi: "Cash Processing Facility",
        title: "Bank run hits the money supply",
        body: "Withdrawals spike and banks ration cash as the quarantine tightens.",
        severity: "danger",
        atDay: 30,
        lore: "The outbreak has reached the money. Depositors are queueing for cash they can hold, and every queue is a crowd. We have two levers: close the banks and buy time, or guarantee deposits and buy belief. Either way, decide before the ATMs do.",
        topic: "The Dollar",
        chapter: "Chapter I: Bank Notes",
        actions: ["guarantee-deposits", "bank-holiday"],
      },
      {
        id: "canon-pandemic",
        archiveId: "GP-04-02",
        level: 0,
        patch: "WORLD",
        title: "WHO declares a pandemic",
        body: "Sustained transmission is confirmed on four continents.",
        severity: "danger",
        atDay: 40,
        lore: "Four continents, sustained transmission, and the word we were avoiding: pandemic. The scenario is no longer an outbreak with a border problem; it is a world with an allocation problem. Every directive from here trades one scarcity against another.",
        topic: "Global",
        chapter: "Chapter IV: Collapse",
        actions: ["close-schools", "close-workplaces"],
      },
      {
        id: "canon-lockdown",
        archiveId: "GP-03-02",
        level: 2,
        patch: "US-NY-NYC-BX",
        poi: "Bronx quarantine checkpoint",
        title: "Lockdown pressure in the outer boroughs",
        body: "Checkpoints, shortages and quarantine friction test city authority.",
        severity: "warning",
        atDay: 55,
        lore: "The outer boroughs are past patience: checkpoints that cannot feed people, shortages that outrun the trucks, and rumours with better distribution than our bulletins. Order is a resource like any other, and we are spending it faster than we are earning it.",
        topic: "Home Front",
        chapter: "Chapter III: The Dark Zone",
        actions: ["close-schools", "close-workplaces"],
      },
      {
        id: "canon-vaccine",
        archiveId: "GP-05-01",
        level: 0,
        patch: "WORLD",
        poi: "Global distribution hub",
        title: "Global vaccine effort takes shape",
        body: "Production lines and stockpiles are pressed into a coordinated release.",
        severity: "success",
        atDay: 90,
        lore: "The countermeasure is real: production lines running round the clock and a stockpile finally moving in one direction. Distribution will be the hard part. Doses do not reach arms by themselves. What the agency does with the first million will define the next hundred days.",
        topic: "Countermeasure",
        chapter: "Chapter V: Response",
        actions: ["surge-beds", "mask-up"],
      },
    ],
  },
  containment: {
    id: "containment",
    label: "Containment",
    suppress: ["ring-vax", "airports-closed", "second-wave", "pandemic-burnout"],
    beats: [
      {
        id: "containment-early-isolation",
        archiveId: "GP-02-02",
        level: 2,
        patch: "US-NY-NYC-MN",
        poi: "Bellevue isolation ward",
        title: "Cases isolated within hours",
        body: "Contact tracers ring every confirmed case before the day is out.",
        severity: "info",
        atDay: 1,
        lore: "The isolation order went out before the lab had a name for it. Every confirmed case is in a negative-pressure room, every close contact has a number and a watcher. This is what being early looks like: expensive, unpopular, and possibly the only thing that works.",
        topic: "Response",
        chapter: "Chapter I: The Halt",
        actions: ["isolate-cases"],
      },
      {
        id: "containment-ring-vax",
        archiveId: "GP-05-02",
        level: 1,
        patch: "US-NY",
        title: "Ring vaccination begins",
        body: "Contacts of contacts are vaccinated to cut the chains before they grow.",
        severity: "info",
        atDay: 3,
        lore: "The rings are small and the vaccinators are fast: contacts of contacts, traced and jabbed before symptoms. It is old smallpox logic with new logistics. If the rings hold, this stays a cluster; if one ring slips, we are back to arithmetic.",
        topic: "Response",
        chapter: "Chapter I: The Halt",
        actions: ["isolate-cases", "surge-beds"],
      },
      {
        id: "containment-travel-ban",
        archiveId: "GP-02-03",
        level: 0,
        patch: "WORLD",
        title: "Travel restrictions land early",
        body: "Air and rail are cut before the first export is confirmed.",
        severity: "warning",
        atDay: 6,
        lore: "The borders closed while the case count was still embarrassing to announce. Industry is screaming, allies are calling, and the model says we bought something like three weeks. Three weeks is a vaccine trial, or a hundred thousand beds. Spend it well.",
        topic: "Response",
        chapter: "Chapter I: The Halt",
        actions: ["suspend-intl-travel", "ground-domestic-travel"],
      },
      {
        id: "containment-contained",
        archiveId: "GP-02-01",
        level: 2,
        patch: "US-NY-NYC-QN",
        title: "Containment holds",
        body: "New cases fall for the fourth straight day in the ring zone.",
        severity: "success",
        atDay: 10,
        lore: "Four days of falling cases inside the ring, the first good news of the operation. Do not say the word yet. Success here looks like an outbreak that never becomes interesting, and that is exactly the kind of success that gets defunded.",
        topic: "Response",
        chapter: "Chapter II: The Line",
        actions: ["mask-up"],
      },
      {
        id: "containment-complacency",
        archiveId: "GP-06-03",
        level: 1,
        patch: "US-DC",
        title: "Pressure to reopen",
        body: "With cases down, officials argue the response is worse than the disease.",
        severity: "warning",
        atDay: 18,
        lore: "The curve is flat, so the argument has flipped: the cure is the crisis now. Restaurants, donors, and an election all want the emergency to be over. It is not over. It is quiet, and quiet is what the pathogen does between rounds.",
        topic: "Politics",
        chapter: "Chapter II: The Line",
        actions: ["mask-up"],
      },
      {
        id: "containment-second-wave",
        archiveId: "GP-06-02",
        level: 1,
        patch: "US-CA",
        title: "Second wave breaks the ring",
        body: "Cases rise again in patches the travel ban never covered.",
        severity: "danger",
        atDay: 30,
        lore: "The ring was a ring, not a wall. Cases are climbing in places the ban never touched, seeded by people who never felt sick. The good news is that we have practice; the bad news is that practice is not immunity.",
        topic: "Second Wave",
        chapter: "Chapter III: The Second Wave",
        actions: ["close-schools", "close-workplaces"],
      },
      {
        id: "containment-exhaustion",
        archiveId: "GP-02-02",
        level: 2,
        patch: "US-NY-NYC-BX",
        title: "Staff exhaustion",
        body: "Hospitals and tracers run past capacity as the second wave peaks.",
        severity: "danger",
        atDay: 50,
        lore: "The tracers are calling in sick and the nurses have been on twelve-hour shifts for six weeks. Systems do not fail all at once; they fail the way a rope frays: one shift, one ward, one tracer at a time. Surge the beds or watch the line break.",
        topic: "Home Front",
        chapter: "Chapter III: The Second Wave",
        actions: ["surge-beds", "mask-up"],
      },
      {
        id: "containment-resolution",
        archiveId: "GP-06-01",
        level: 0,
        patch: "WORLD",
        title: "The line holds",
        body: "The second wave is contained and the emergency committee stands down.",
        severity: "success",
        atDay: 75,
        lore: "The second wave is down to sporadic cases and the committee is standing down. We contained it because the agency kept spending when the polls said stop, not because one measure was perfect. Write it down. The next one starts with what we learned from this one.",
        topic: "Resolution",
        chapter: "Chapter IV: The Aftermath",
        actions: ["isolate-cases"],
      },
    ],
  },
};

export function scriptToDefs(beats: ScriptedBeat[]): EventDef[] {
  return beats.map(({ day, ...beat }) => ({
    ...beat,
    when: undefined,
    atDay: day,
    nature: "scripted",
  }));
}

export function mergeEventDefs(
  base: EventDef[],
  story: Story,
  script?: ScriptedBeat[],
): EventDef[] {
  const suppressed = new Set(story.suppress ?? []);
  const beats = script ? scriptToDefs(script) : story.beats;
  const replacements = new Map<string, string>();
  for (const id of suppressed) {
    const archiveId = base.find((def) => def.id === id)?.archiveId;
    const beat = archiveId
      ? beats.find((candidate) => candidate.archiveId === archiveId)
      : undefined;
    if (beat) replacements.set(id, beat.id);
  }
  const rewire = (def: EventDef): EventDef => {
    const requires = def.requires?.map((id) => replacements.get(id) ?? id);
    if (!requires || requires.every((id, index) => id === def.requires?.[index])) return def;
    return { ...def, requires };
  };
  const kept = base.filter((def) => !suppressed.has(def.id));
  return [...kept.map(rewire), ...beats.map(rewire)];
}

export function eventDefsFor(config: RunConfig): EventDef[] {
  return mergeEventDefs(DEFAULT_EVENTS, STORIES[config.story ?? "canon"], config.script);
}
