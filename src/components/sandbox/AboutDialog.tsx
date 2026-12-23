import { useState } from "react";
import { Ban, BookOpen, Database, Share2, Sigma } from "@/components/shd/icons";
import { StatusTag, TabStrip, TerminalDialog } from "@/components/shd/kit";

interface AboutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const VIEW_TABS = [
  { id: "model", label: "The Model" },
  { id: "attribution", label: "Attribution" },
] as const;

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="hud-meta flex items-center gap-1.5 text-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function ModelView() {
  return (
    <div className="flex flex-col gap-4 text-sm">
      <Section
        title="From the fiction"
        icon={<BookOpen className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          In the game, Green Poison, formally Variola chimera, is a genetically engineered smallpox
          super-virus created by Dr. Gordon Amherst, who aimed for an 80-90% mortality rate. It was
          dispersed on contaminated dollar bills during Black Friday and amplified by shopping
          crowds, spreading globally while the government still assumed it was a bad flu season. It
          is also called the Dollar Flu, Money Pox, Cash Pox and The Legal Tender.
        </p>
      </Section>
      <Section
        title="What we extrapolate"
        icon={<Sigma className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          The sandbox starts in New York City in December 2026 and runs one stochastic
          metapopulation model over a patch tree: 5 NYC boroughs roll up into New York State, 50
          states and DC into the United States, ~250 countries into the world. Disease is a staged
          SEIR with hospital compartments, capacity-dependent fatality, gravity-model air and
          commuter travel, deterministic event detectors, and an overridable agency-response ladder.
          Randomness is counter-based, so a seed reproduces the exact run anywhere.
        </p>
      </Section>
      <Section
        title="What it is not"
        icon={<Ban className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          No age structure, no viral mutation, no waning immunity, no macro-economic model: the
          banknote route is a fixed seed and the bank orders are narrative. No hospital allocation
          either. It is an entertainment-grade model: useful for intuition, not for policy.
        </p>
      </Section>
      <Section
        title="Share seeds"
        icon={<Share2 className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          A <span className="font-data text-xs">DF1.…</span> code stores the start state, never
          results: parameters, seed, measures, trust and stockpiles. Paste it, or open the
          permalink, and the identical run is recomputed. Codes carry a model version: older codes
          migrate, and newer ones fail loudly instead of silently diverging.
        </p>
      </Section>
      <div className="flex flex-wrap gap-1">
        <StatusTag status="alert">Model, not prophecy</StatusTag>
        <StatusTag status="nominal">Inspired by, not affiliated with, The Division</StatusTag>
        <StatusTag status="standby">Base UI</StatusTag>
      </div>
    </div>
  );
}

function AttributionView() {
  return (
    <div className="flex flex-col gap-4 text-sm">
      <Section
        title="Fiction and canon"
        icon={<BookOpen className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          The Division, its world, Green Poison, SHD and ISAC belong to Ubisoft and the Tom Clancy
          estate. This is an unaffiliated fan work. Canon claims come from the Division lore book
          and wiki, tagged in the research dossier beside the code.
        </p>
      </Section>
      <Section
        title="Geodata"
        icon={<Database className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          Country codes and names from world-countries; populations from the World Bank, 2023; US
          states from the 2020 Census; NYC borough boundaries from NYC Open Data, published by DCP;
          map geometry from world-atlas and us-atlas, both Natural Earth.
        </p>
      </Section>
      <Section title="Type">
        <p className="text-muted-foreground">
          Borda for display is a local webfont. Chakra Petch for body and Share Tech Mono for data
          are served by fontsource.
        </p>
      </Section>
      <Section title="Software">
        <p className="text-muted-foreground">
          React, PixiJS, d3-geo and TopoJSON, Zustand, Base UI, Zod, Recharts, TanStack Table and
          Virtual, Tabler icons, Tailwind CSS, Vite, Vitest and Biome.
        </p>
      </Section>
      <Section
        title="Research"
        icon={<Sigma className="size-3.5 text-primary" aria-hidden="true" />}
      >
        <p className="text-muted-foreground">
          Epidemiology drawn from the pandemic-measures evidence reports in docs/research, each with
          its own sources. Provenance is tagged canon, wiki, inference, research or placeholder.
        </p>
      </Section>
    </div>
  );
}

export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  const [view, setView] = useState<"model" | "attribution">("model");
  return (
    <TerminalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="DOLLAR FLU // OUTBREAK SANDBOX"
      subtitle="The Division's Dollar Flu, extrapolated with real epidemiology · a sandbox, not a prophecy"
    >
      <TabStrip
        className="min-w-0 self-start"
        tabs={[...VIEW_TABS]}
        value={view}
        onValueChange={(id) => setView(id === "attribution" ? "attribution" : "model")}
      />
      {view === "model" ? <ModelView /> : <AttributionView />}
    </TerminalDialog>
  );
}
