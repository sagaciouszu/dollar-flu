import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useCivilianImpact } from "@/stores/runStore";
import { CIVILIAN_DOMAINS } from "@/sim/civilian-impact";
import { cn } from "@/lib/utils";

/** Side-panel summary of the civilian impact books, in the LiveBeat/ReUI idiom. */
export function CivilianImpactSummary() {
  const reading = useCivilianImpact();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <section className="space-y-3">
        <Skeleton className="h-5 w-40" />
        {CIVILIAN_DOMAINS.map((id) => (
          <div key={id} className="flex items-center gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </section>
    );
  }

  try {
    const { day, domains, worst, transportScale, contactMultiplier, complianceMultiplier } =
      reading;
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            Civilian Impact
          </h3>
          <span className="font-data text-xs text-muted-foreground">D{day}</span>
        </div>

        {CIVILIAN_DOMAINS.map((id) => {
          const d = domains[id];
          if (!d) return null;
          return (
            <div
              key={id}
              data-domain={id}
              data-worst={id === worst ? "true" : undefined}
              data-rung={d.rung}
              className={cn(
                "flex items-center gap-2 border-b border-border/60 pb-1",
                id === worst && "text-foreground",
              )}
            >
              <span aria-hidden="true" className="text-xs">
                {d.glyph}
              </span>
              <span className="min-w-0 flex-1 text-sm">{d.label}</span>
              <span className="text-xs text-muted-foreground">{d.line}</span>
            </div>
          );
        })}

        <p className="pt-1 text-xs text-muted-foreground">
          Scale {transportScale.toFixed(2)} · contact × {contactMultiplier.toFixed(2)} · compliance
          × {complianceMultiplier.toFixed(2)}
        </p>
      </section>
    );
  } catch (err) {
    if (!error) {
      setError(err instanceof Error ? err.message : "Civilian impact read failed");
      toast.error("Civilian impact books could not be read", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    }
    return (
      <section className="rounded-md border border-destructive/40 p-3 text-xs text-destructive">
        Civilian impact unavailable — {error ?? "read failed"}. Retrying on next step.
      </section>
    );
  }
}
