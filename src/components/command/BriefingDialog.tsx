import { BracketButton, Keycap, TerminalDialog } from "@/components/shd/kit";
import { useSandbox } from "@/store/sandbox";

interface Section {
  title: string;
  body: string;
}

const SECTIONS: Section[] = [
  {
    title: "Your post",
    body: "You are the SHD analyst on the outbreak desk. You do not treat patients or drive the trucks: you read what the day brings and decide what the agency does next.",
  },
  {
    title: "The four pressures",
    body: "Hospitals: over capacity, more people die. Public trust: low trust loses compliance. Government trust governs closures; public-health trust governs vaccination and isolation. Social strain: restrictions breed protest, court challenges and ignored orders. Cash: this disease spreads on money; hoarding and bank runs move more of it.",
  },
  {
    title: "The loop",
    body: "A transmission arrives, stamped with its severity and source. Read the event page: the prose, the figures, the lore and the archive links. Decide: issue one order or hold. The day resolves. What you chose comes back later as a follow-up, or closes a door that will not reopen.",
  },
  {
    title: "The clock",
    body: "The clock is yours, but it no longer waits for you. After an order or a hold, one day resolves by itself. SPACE holds the clock, and SPACE resumes it; when nothing is near, JUMP skips to the next horizon.",
  },
  {
    title: "What cannot be undone",
    body: "Nothing rewinds. Temporary measures can be lifted later at a cost; standing orders cannot be re-decided, and some can never be lifted at all. Every order is written into the log and the verdict.",
  },
  {
    title: "How a run ends",
    body: "Contained: fourteen clear days. Protected: most of the population immune. Horizon: 720 days. Collapse: the verdict opens, and you may continue into the aftermath.",
  },
  {
    title: "The board",
    body: "Map centre at WORLD, US and NYC, one lens at a time. The left rail browses DOSSIER, INBOX and LOG. When an event opens, the board reflows: the event page owns the centre-left, the map and status move right, and the queue and log sit beneath. Below board width the page stacks. The archive and this briefing live in the run menu.",
  },
  {
    title: "Reading it",
    body: "Text scale is in Controls (100%, 112.5%, 125%) and every screen follows it. State is always a glyph and a word, never colour alone. Shortcuts are in the keycap footer, or the ? sheet on a narrow screen. Reduced motion is honoured.",
  },
];

/** The field briefing: what this post is, what the player controls and what ends a run. */
export function BriefingDialog() {
  const open = useSandbox((s) => s.briefingOpen);
  const close = useSandbox((s) => s.closeBriefing);
  return (
    <TerminalDialog
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
      title="FIELD BRIEFING"
      subtitle="Outbreak watch · read once, re-open any time"
      footer={
        <>
          <Keycap label="Close">ESC</Keycap>
          <BracketButton size="sm" variant="bracket" className="ml-auto" onClick={close}>
            Close briefing
          </BracketButton>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-1">
            <h3 className="hud-meta text-foreground">{section.title}</h3>
            <p className="text-sm text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
    </TerminalDialog>
  );
}
