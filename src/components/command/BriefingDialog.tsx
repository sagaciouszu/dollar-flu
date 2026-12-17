import { BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { GOAL_BRIEFS } from "@/lib/goals";
import { saveBriefingSeen } from "@/lib/settings";
import { useSandbox } from "@/store/sandbox";

interface Section {
  title: string;
  body?: string;
  items?: { label: string; text: string }[];
}

const SECTIONS: Section[] = [
  {
    title: "Your post",
    body: "You are the SHD analyst on the outbreak desk. You do not treat patients and you do not drive trucks. You read what the day sends, and you decide what the agency does next. They will hand you a brick and a beacon. I have always liked the beacon: it makes the dark feel chosen. Try not to fall in love with it.",
  },
  {
    title: "The work",
    items: [
      {
        label: "Read",
        text: "A transmission opens with its severity and source. Read the page: what happened, where, how bad. Skip the adjectives, keep the numbers. If that is hard, do it anyway.",
      },
      {
        label: "Weigh",
        text: "Each order shows its effect, its cost, its delay and the Rt move it buys. If you cannot say what an order buys and what it costs, you are not ready to give it.",
      },
      {
        label: "Decide",
        text: "Issue one, or hold. A hold costs trust and strain. Standing orders ask you to hold the key: I would rather you hesitate there than be quick. Quick is how people in this building become a footnote.",
      },
      {
        label: "Watch",
        text: "The day resolves. The report names what changed. Believe it before you believe the press.",
      },
      {
        label: "Remember",
        text: "The choice returns: a follow-up, a promise, or a closed door. The door is a consequence you still own.",
      },
    ],
  },
  {
    title: "The four pressures",
    items: [
      {
        label: "Beds",
        text: "Full beds kill. A surge adds beds; contact measures slow the wave. Do not confuse the two, and do not let anyone else.",
      },
      {
        label: "Trust",
        text: "The lower reservoir limits you. Reassurance restores it; enforcement spends it. Everyone wants both. You choose.",
      },
      {
        label: "Strain",
        text: "Restrictions breed resistance. Enforcement adds it; reassurance eases it. The street keeps a ledger even when we do not.",
      },
      {
        label: "Cash",
        text: "Money carried it in, and a growing outbreak contaminates it. A bank holiday or guarantee calms it. The economy was never a separate crisis.",
      },
    ],
  },
  {
    title: "Your objectives",
    items: GOAL_BRIEFS.map((goal) => ({ label: goal.label, text: goal.text })),
  },
  {
    title: "The clock",
    body: "One day resolves after an order or a hold. Space advances the day while a decision is open. With none open, it holds the clock, and the same key resumes it. Jump skips to the next horizon when nothing is close. I will not pretend the opening is not slow. It is. Use it.",
  },
  {
    title: "The shift ends",
    items: [
      { label: "Contained", text: "Fourteen clear days." },
      { label: "Protected", text: "Enough immune to stop the outbreak." },
      { label: "Horizon", text: "365 days." },
      {
        label: "Collapse",
        text: "The ladder fails. The verdict opens; you may stay for the aftermath.",
      },
    ],
  },
  {
    title: "What stays",
    body: "A decision cannot be undone. A measure can be lifted, at the price of its protection. Some orders can never be lifted. The Dark Zone seals the heart of the city for the rest of the run. Every order is in the log and in the verdict, and R rewinds a finished run to day 0. History is written by whoever survives to file it. File it honestly.",
  },
];

/** The field briefing: what this post is, what the player controls and what ends a run. */
export function BriefingDialog() {
  const open = useSandbox((s) => s.briefingOpen);
  const close = useSandbox((s) => s.closeBriefing);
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
      <div className="flex flex-col gap-4">
        {SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-1.5">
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
        ))}
      </div>
    </TerminalDialog>
  );
}
