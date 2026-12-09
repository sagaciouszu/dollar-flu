import { Ban, BookOpen, Database, Share2, Sigma } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AboutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{"Dollar Flu // Outbreak Sandbox"}</DialogTitle>
          <DialogDescription>
            The Division’s Dollar Flu, extrapolated with real epidemiology - a sandbox, not a
            prophecy.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 text-sm">
          <section className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-tight">
              <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
              From the fiction
            </h3>
            <p className="text-muted-foreground">
              In the game, Green Poison - “Smallpox Variola Chimera” - is a genetically engineered
              smallpox super-virus created by Dr. Gordon Amherst, who aimed for a 80-90% mortality
              rate. It was dispersed on contaminated dollar bills during Black Friday and amplified
              by shopping crowds, spreading globally before anyone realised it was not a bad flu
              season. It is also called the Dollar Flu, Money Pox, Cash Pox and The Legal Tender.
            </p>
          </section>

          <section className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-tight">
              <Sigma className="size-3.5 text-primary" aria-hidden="true" />
              What we extrapolate
            </h3>
            <p className="text-muted-foreground">
              The sandbox starts today in New York City and runs one stochastic metapopulation model
              over a patch tree: 5 NYC boroughs roll up into New York State, 51 states into the
              United States, ~250 countries into the world. Disease is a staged SEIR with hospital
              compartments, capacity-dependent fatality, gravity-model air and commuter travel,
              deterministic event detectors, vaccine stockpiles, and an overridable agency-response
              ladder. Randomness is counter-based, so a seed reproduces the exact run anywhere.
            </p>
          </section>

          <section className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-tight">
              <Ban className="size-3.5 text-primary" aria-hidden="true" />
              What it is not
            </h3>
            <p className="text-muted-foreground">
              No age structure, no viral mutation, no waning immunity, no economic model, no
              hospital allocation. It is an entertainment-grade model: useful for intuition, not for
              policy.
            </p>
          </section>

          <section className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-tight">
              <Database className="size-3.5 text-primary" aria-hidden="true" />
              Data
            </h3>
            <p className="text-muted-foreground">
              Country codes and names from world-countries; populations from the World Bank (2023);
              US states from the 2020 Census; NYC borough boundaries from NYC Open Data (DCP); map
              geometry from world-atlas and us-atlas.
            </p>
          </section>

          <section className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-tight">
              <Share2 className="size-3.5 text-primary" aria-hidden="true" />
              Share seeds
            </h3>
            <p className="text-muted-foreground">
              A <span className="font-data text-xs">DF1.…</span> code stores only the inputs -
              parameters, seed, interventions - never results. Paste it (or open the permalink) and
              the identical run is recomputed. Codes carry a model version so stale ones fail loudly
              instead of silently diverging.
            </p>
          </section>

          <div className="flex flex-wrap gap-1">
            <Badge variant="warning-light">Model, not prophecy</Badge>
            <Badge variant="info-light">Inspired by, not affiliated with, The Division</Badge>
            <Badge variant="primary-outline">ReUI · Base UI</Badge>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
