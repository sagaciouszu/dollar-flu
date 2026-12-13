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
    title: "How a day runs",
    body: "Read the next-day strip. Open the dossier. Weigh each directive's effect, cost and delay. Issue one, or hold. Then advance the day. The clock is yours; nothing moves until you do.",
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
    title: "Reading the board",
    body: "Map centre, three levels: WORLD, US, NYC and one lens at a time. Dossier left, with DOSSIER, INBOX and LOG. Status right: condition, beds, trust, strain, cash. Archive and this briefing live in the run menu.",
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
