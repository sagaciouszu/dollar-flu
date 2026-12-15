import { BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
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
    body: "You sit at the outbreak desk as the SHD analyst. You do not treat patients and you do not drive trucks. You read what the day sends and you decide what the agency does next.",
  },
  {
    title: "Your first ten minutes",
    items: [
      {
        label: "Read",
        text: "A transmission opens with its severity and source. Read the page: what happened, where, how bad. The figures and the lore at its foot are the evidence.",
      },
      {
        label: "Weigh",
        text: "Every order shows what it does, what it costs, when it lands and the Rt move it buys. Compare them before you commit.",
      },
      {
        label: "Decide",
        text: "Issue one order, or hold. A hold is not free: it erodes trust and adds strain. Standing orders ask you to hold the key, because they cannot be taken back.",
      },
      {
        label: "Watch",
        text: "The day resolves on its own and the report names what changed: cases, beds, deaths, transmissions. The map follows the outbreak.",
      },
      {
        label: "Remember",
        text: "Days later the choice returns: a follow-up, a promise with a deadline, or a door that stays closed. The session tape above the board tracks the run.",
      },
    ],
  },
  {
    title: "The four pressures",
    body: "Every order trades one against another. The status rail and the condition ladder grade them.",
    items: [
      {
        label: "Hospitals",
        text: "Over capacity means more people die. A surge adds beds and staff but does not slow the wave; contact measures slow it.",
      },
      {
        label: "Trust",
        text: "Government trust holds closures. Public-health trust holds vaccination and isolation. The lower one limits you. Reassurance restores it; enforcement spends it.",
      },
      {
        label: "Strain",
        text: "Restrictions breed protest, court challenges and ignored orders. Enforcement adds strain. Reassurance and lifting measures ease it.",
      },
      {
        label: "Cash",
        text: "Notes carried the virus into the city. It now spreads person to person, and a growing outbreak contaminates cash again. Hoarding and bank runs move more of it; a bank holiday or a deposit guarantee calms it.",
      },
    ],
  },
  {
    title: "The clock",
    body: "Auto-advance, on by default, resolves one day after an order or a hold. With it off, advance yourself. With a decision open, Space resolves the day; otherwise Space holds the clock and resumes it. Jump skips to the next horizon when nothing is close. The opening days run one beat at a time.",
  },
  {
    title: "The board",
    body: "An open event takes the centre-left. The map and the status rail move right. The queue and the log sit under the page, and the session tape runs beneath the board. With nothing open, the map is the centre. At WORLD, US and NYC you get one lens at a time. Below board width an open page, its log and the queue stack in one column.",
  },
  {
    title: "What cannot be undone",
    body: "A decision cannot be undone. An ended run can rewind to day 0 with R, which starts it over from the same config. A temporary measure can be lifted, giving up its protection. A standing order cannot be decided again while it is in force, and some can never be lifted. The Dark Zone is the permanent cordon: once declared it seals the heart of the city for the rest of the run. Every order goes into the log and into the verdict.",
  },
  {
    title: "How a run ends",
    items: [
      { label: "Contained", text: "Fourteen clear days with no active cases." },
      { label: "Protected", text: "Enough of the population immune to stop the outbreak." },
      { label: "Horizon", text: "720 days, the end of the record." },
      {
        label: "Collapse",
        text: "The condition ladder fails. The verdict opens and you may continue into the aftermath.",
      },
    ],
  },
  {
    title: "Reading it",
    items: [
      { label: "Text", text: "Text scale is in Controls and every screen follows it." },
      { label: "State", text: "Always a glyph and a word, never colour alone." },
      { label: "Keys", text: "The keycap footer, or the ? sheet on a narrow screen." },
      { label: "Motion", text: "Reduced motion is honoured." },
    ],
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
      subtitle="Read once · re-open from the command bar"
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
