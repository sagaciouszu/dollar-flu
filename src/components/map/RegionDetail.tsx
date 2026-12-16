import { useEffect } from "react";
import { hotspotOrders } from "@/components/map/hotspot-orders";
import { X } from "@/components/shd/icons";
import { BracketButton, StatusTag } from "@/components/shd/kit";
import { type RumourStage, rumourOutcome, rumourStage, rumourUnresolved } from "@/lib/rumours";
import { formatCompact } from "@/lib/series";
import { STATUS, statusOfLoad } from "@/lib/status";
import { activeOf } from "@/sim/aggregate";
import { DIRECTIVES, directiveCost } from "@/sim/directives";
import { activeKinds } from "@/sim/interventions";
import { patchRt } from "@/sim/rt";
import type { DiseaseParams, PatchEpi, PatchId } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

export interface RegionDetailProps {
  patch: PatchId;
  name: string;
  state: PatchEpi;
  population: number;
  params?: DiseaseParams;
  contactModifier: number;
  /** Regions growing in this view, and how many it has: broad growth is a travel call. */
  growing: number;
  regions: number;
  onClose: () => void;
}

const STAGE_LABEL: Record<RumourStage, string> = {
  open: "UNVERIFIED",
  verifying: "VERIFYING",
  "verified-true": "CONFIRMED",
  "verified-false": "DISMISSED",
  acted: "ACTED",
  ignored: "IGNORED",
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex min-w-0 items-baseline justify-between gap-2 border-b border-border/40 py-0.5">
    <dt className="hud-meta shrink-0">{label}</dt>
    <dd className="truncate font-data text-xs tabular-nums text-foreground">{value}</dd>
  </div>
);

/**
 * The selected region's detail: its real numbers and the response orders that
 * fit its state. Orders are the event system's own directives, issued through
 * the same store action an event order uses, so nothing here is a second
 * response system.
 */
export function RegionDetail({
  patch,
  name,
  state,
  population,
  params,
  contactModifier,
  growing,
  regions,
  onClose,
}: RegionDetailProps) {
  const day = useSandbox((s) => s.day);
  const level = useSandbox((s) => s.level);
  const config = useSandbox((s) => s.config);
  const resolutions = useSandbox((s) => s.resolutions);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const rumours = useSandbox((s) => s.rumours);
  const raiseRumour = useSandbox((s) => s.raiseRumour);
  const actOnRumour = useSandbox((s) => s.actOnRumour);
  const verifyRumour = useSandbox((s) => s.verifyRumour);
  const ignoreRumour = useSandbox((s) => s.ignoreRumour);

  const active = activeOf(state);
  const activeShare = active / Math.max(1, population);
  const per100k = activeShare * 1e5;
  const capacity = params ? (params.capacityPer100k * population) / 1e5 : 0;
  const pressure = capacity > 0 ? state.h / capacity : 0;
  const rt = params ? patchRt(state, population, params, contactModifier) : 1;
  const loadStatus = statusOfLoad(pressure);
  const orders = hotspotOrders({
    pressure,
    active,
    activeShare,
    rt,
    growing,
    regions,
    inForce: new Set(activeKinds(config, day)),
  });
  // One order per region per day: the same refusal rule an event decision has.
  const eventId = `hotspot:${patch}:${day}`;
  const issued = resolutions.find((entry) => entry.eventId === eventId);

  // Talk gathers where the outbreak is: the day's rumour is raised once and
  // kept, deterministically, from the run seed.
  useEffect(() => {
    // The day is a trigger: a new day can raise new talk.
    void day;
    raiseRumour(patch, activeShare, pressure);
  }, [patch, day, activeShare, pressure, raiseRumour]);
  const rumour = [...rumours].reverse().find((entry) => entry.patch === patch) ?? null;
  const stage = rumour ? rumourStage(rumour, day) : null;
  const showRumour =
    rumour !== null && stage !== null && (rumourUnresolved(rumour) || rumour.day === day);

  return (
    <section
      aria-label="Region detail"
      data-testid="region-detail"
      className="flex flex-col gap-2 border border-border/60 bg-background/60 p-2"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="hud-meta hud-meta-sub truncate">{patch}</span>
          <span className="hud-title truncate text-sm font-semibold uppercase">{name}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {capacity > 0 && <StatusTag status={loadStatus}>{STATUS[loadStatus].label}</StatusTag>}
          <BracketButton
            size="sm"
            variant="ghost"
            aria-label="Close region detail"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </BracketButton>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-data text-xs min-[600px]:grid-cols-3 board:grid-cols-5">
        <Stat label="ACTIVE" value={formatCompact(active)} />
        <Stat label="PER 100K" value={formatCompact(Math.round(per100k))} />
        <Stat label="RT" value={rt.toFixed(2)} />
        <Stat
          label="WARDS"
          value={`${formatCompact(state.h)}${capacity > 0 ? ` / ${formatCompact(capacity)}` : ""}`}
        />
        <Stat label="DEATHS" value={formatCompact(state.d)} />
      </dl>

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="hud-meta">Response</span>
          <span className="font-data text-xs text-muted-foreground">Issuing resolves the day</span>
        </div>
        {orders.length === 0 && !issued ? (
          <p className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            No response indicated {"//"} every fitting measure is in force
          </p>
        ) : issued ? (
          <p className="font-data text-xs uppercase tracking-widest text-muted-foreground">
            ISSUED {"//"} <span className="text-foreground">{issued.label}</span>
          </p>
        ) : (
          <div className="grid gap-1 board:grid-cols-3">
            {orders.map((entry) => {
              const directive = DIRECTIVES[entry.id];
              const cost = directiveCost(directive);
              const costLabel =
                cost.trust === undefined
                  ? "NO COST"
                  : cost.trust >= 0
                    ? `TRUST −${cost.trust.toFixed(2)}`
                    : `TRUST +${Math.abs(cost.trust).toFixed(2)}`;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => issueDirective(entry.id, { eventId, level, patch, day })}
                  className="flex min-w-0 flex-col items-start gap-0.5 border border-border/60 px-2 py-1.5 text-left transition-colors hover:border-primary/70 hover:text-foreground"
                >
                  <span className="flex w-full items-baseline justify-between gap-2">
                    <span className="truncate font-display text-xs uppercase tracking-wider">
                      {directive.label}
                    </span>
                    <span className="shrink-0 font-data text-xs text-muted-foreground">
                      {costLabel}
                    </span>
                  </span>
                  <span className="line-clamp-2 font-data text-xs text-muted-foreground">
                    {entry.reason} · {directive.description.replace(/^Agency-wide: /, "")}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showRumour && rumour && stage && (
        <div data-testid="rumour" className="flex flex-col gap-1 border-t border-border/60 pt-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="hud-meta">Unverified talk</span>
            <span className="font-data text-xs text-muted-foreground">
              D{rumour.day} · {STAGE_LABEL[stage]}
            </span>
          </div>
          <p className="font-data text-xs leading-relaxed text-foreground">“{rumour.claim}”</p>
          {(stage === "open" || stage === "verifying") && (
            <div className="flex flex-wrap gap-1">
              <BracketButton size="sm" variant="bracket" onClick={() => actOnRumour(rumour.id)}>
                ACT
              </BracketButton>
              {stage === "open" && (
                <BracketButton size="sm" onClick={() => verifyRumour(rumour.id)}>
                  VERIFY
                </BracketButton>
              )}
              <BracketButton size="sm" onClick={() => ignoreRumour(rumour.id)}>
                IGNORE
              </BracketButton>
            </div>
          )}
          {stage === "verifying" && (
            <p className="font-data text-xs text-muted-foreground">
              Confirmation clears on D{rumour.verifyDay ?? day}. The outbreak does not wait.
            </p>
          )}
          {stage === "verified-true" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-data text-xs text-success">
                CONFIRMED {"//"} the talk holds
              </span>
              <BracketButton size="sm" variant="bracket" onClick={() => actOnRumour(rumour.id)}>
                ACT
              </BracketButton>
              <BracketButton size="sm" onClick={() => ignoreRumour(rumour.id)}>
                DISMISS
              </BracketButton>
            </div>
          )}
          {stage === "verified-false" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-data text-xs text-muted-foreground">
                DISMISSED {"//"} no signal
              </span>
              <BracketButton size="sm" onClick={() => ignoreRumour(rumour.id)}>
                DISMISS
              </BracketButton>
            </div>
          )}
          {(stage === "acted" || stage === "ignored") && rumour.outcome && (
            <p className="font-data text-xs uppercase tracking-wider text-muted-foreground">
              {rumourOutcome(rumour.truth, stage === "acted" ? "act" : "ignore").label}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
