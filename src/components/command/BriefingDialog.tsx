import { useState } from "react";
import { BracketButton, Keycap, TabStrip, TerminalDialog } from "@/components/shd/kit";
import { GOAL_BRIEFS } from "@/lib/goals";
import { loadBriefingSeen, saveBriefingSeen } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

interface Section {
  title: string;
  /** The short tab label a re-opened briefing shows instead of the wall. */
  tab: string;
  body?: string;
  items?: { label: string; text: string }[];
}

const SECTIONS: Section[] = [
  {
    title: "Your post",
    tab: "POST",
    body: "You're the analyst on the outbreak desk. Directive 51 activated you into a city that has already failed: the wards are past their count, the agencies are answering each other, and the numbers on the board are what remains, not what started it. You don't treat anyone and you don't drive anything. You read what the day sends, and you tell what is left of the response what to do next. They'll give you a brick and a beacon. I've always liked the beacon. It makes the dark feel chosen. Try not to fall in love with it.",
  },
  {
    title: "The work",
    tab: "WORK",
    items: [
      {
        label: "Read",
        text: "Every file opens with its severity and its source, then the page. What happened, where, how bad. Keep the numbers, let the adjectives go. Some of it is hard to read. Read it anyway.",
      },
      {
        label: "Weigh",
        text: "An order shows what it buys, what it costs, how long it takes and what it does to Rt. If you can't say all four out loud, don't give it.",
      },
      {
        label: "Decide",
        text: "Issue one, or hold. A hold spends trust and strain. Some orders want you to hold the key while you think. I'd rather you hesitate there than be quick: quick is how people in this building become a footnote.",
      },
      {
        label: "Watch",
        text: "The day closes. The report says what changed. Believe it before you believe the press.",
      },
      {
        label: "Remember",
        text: "Choices come back: a follow-up, a promise, a closed door. The door is still yours to answer for.",
      },
    ],
  },
  {
    title: "The four pressures",
    tab: "PRESSURES",
    items: [
      {
        label: "Beds",
        text: "Full beds kill. A surge adds beds; distancing slows the wave. Don't confuse the two, and don't let anyone else.",
      },
      {
        label: "Trust",
        text: "The lower reservoir limits you. Reassurance restores it; enforcement spends it. Everyone wants both. You choose.",
      },
      {
        label: "Strain",
        text: "Restrictions breed resistance. Enforcement feeds it, reassurance eases it. The street keeps a ledger even when we don't.",
      },
      {
        label: "Cash",
        text: "Money brought it in, and a growing outbreak spoils it. A bank holiday or a guarantee buys calm. The economy was never a separate crisis.",
      },
    ],
  },
  {
    title: "Your objectives",
    tab: "OBJECTIVES",
    items: GOAL_BRIEFS.map((goal) => ({ label: goal.label, text: goal.text })),
  },
  {
    title: "The clock",
    tab: "CLOCK",
    body: "A day passes for every order or hold. While a decision is open, Space moves the day on. With none open, Space stops the clock, and the same key starts it again. Jump skips to the next horizon when nothing is close. I won't pretend the opening is fast. It isn't. Use it.",
  },
  {
    title: "The shift ends",
    tab: "ENDS",
    items: [
      { label: "Contained", text: "Fourteen clear days in a row. The line holds." },
      { label: "Protected", text: "Enough people immune to stop it." },
      {
        label: "Horizon",
        text: "A year. Day 365. The city still working is the hard win - hold the line, and it is yours.",
      },
      {
        label: "Collapse",
        text: "The ladder fails. The verdict opens. It is the expected end of this outbreak, and the reason a held line is worth anything. You can stay for the aftermath.",
      },
    ],
  },
  {
    title: "What stays",
    tab: "STAYS",
    body: "Decisions can't be undone. Measures can be lifted, at the price of what they were protecting. Some orders can never be lifted. The Dark Zone seals the heart of the city for the rest of the run. Every order you give is in the log and in the verdict, and R rewinds a finished run to day zero. History gets filed by whoever survives it. File it straight.",
  },
];

/** One briefing section, shared by the first-read wall and the re-open tabs. */
function SectionBody({ section }: { section: Section }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="hud-meta text-foreground">{section.title}</h3>
      {section.body && <p className="text-sm text-muted-foreground">{section.body}</p>}
      {section.items && (
        <dl className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-3 gap-y-1">
          {section.items.map((item) => (
            <div key={item.label} className="contents text-sm">
              <dt className="hud-meta text-foreground">{item.label}</dt>
              <dd className="text-muted-foreground">{item.text}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** The field briefing: what this post is, what the player controls and what ends a run. */
export function BriefingDialog() {
  const open = useSandbox((s) => s.briefingOpen);
  const close = useSandbox((s) => s.closeBriefing);
  // The first read is the whole wall; a re-open is a lookup, so it gets tabs.
  const reopen = open && loadBriefingSeen();
  const [tab, setTab] = useState(SECTIONS[0].title);
  const dismiss = (): void => {
    saveBriefingSeen();
    close();
  };
  return (
    <TerminalDialog
      open={open}
      onOpenChange={(value) => {
        if (!value) dismiss();
      }}
      title="FIELD BRIEFING"
      subtitle="Calvin McManus · read once, re-open from the command bar"
      footer={
        <>
          <Keycap label="Close">ESC</Keycap>
          <BracketButton size="sm" variant="bracket" className="ml-auto" onClick={dismiss}>
            Close briefing
          </BracketButton>
        </>
      }
    >
      {reopen ? (
        <TabStrip
          tabs={SECTIONS.map((section) => ({ id: section.title, label: section.tab }))}
          value={tab}
          onValueChange={setTab}
          trailing={
            <span className="hud-meta hud-meta-sub">
              {SECTIONS.findIndex((section) => section.title === tab) + 1} OF {SECTIONS.length}
            </span>
          }
        >
          <div className="pt-3">
            {SECTIONS.filter((section) => section.title === tab).map((section) => (
              <SectionBody key={section.title} section={section} />
            ))}
          </div>
        </TabStrip>
      ) : (
        <div className="flex flex-col gap-4">
          {SECTIONS.map((section) => (
            <SectionBody key={section.title} section={section} />
          ))}
        </div>
      )}
    </TerminalDialog>
  );
}
