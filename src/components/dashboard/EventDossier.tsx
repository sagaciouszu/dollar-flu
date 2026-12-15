import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "@/components/shd/icons";
import { BracketButton, Dossier, Prose, StatLine, TextLink } from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { type ResourceConcept, ResourceGlyph, statConcept } from "@/lib/resource-glyphs";
import { archiveById } from "@/sim/model/archive";
import type { EventRecord, EventSeverity } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { EndingBeat, FileRecord, IssueBar, NowBracket, OrderLadder } from "./LiveBeat";

const ASSESSMENT: Record<EventSeverity, string> = {
  info: "Informational. No immediate action required.",
  warning: "Conditions degrading. Monitor and prepare.",
  danger: "Hostile conditions. Immediate response advised.",
  success: "Situation improving. Hold the line.",
};

const LEVEL_LABEL = { 0: "WORLD", 1: "US", 2: "NYC" } as const;

/** Story turns that deserve weight even when they carry no order. */
const PIVOTAL_IDS = new Set([
  "index-cluster",
  "canon-index-cluster",
  "pandemic-first-export",
  "pandemic-pheic",
  "pandemic-declared",
  "us-emergency",
  "shd-activated",
  "nyc-emergency",
  "vaccine-trial-failure",
  "vaccine-retrial-success",
]);

/**
 * The order card for one event: every option's effect, cost, forecast and
 * exact Rt move, the hold rule for irreversible orders, the issued/held
 * stamp and the explicit do-nothing consequence. It is one full-width block
 * so the same anatomy serves the rail and the decision page hero.
 */
export function OrderCard({ event }: { event: EventRecord }) {
  return <OrderLadder event={event} />;
}

/**
 * The dossier page for one event: severity, previous/next navigation, lore,
 * archive links, stats, related transmissions and, unless the caller places
 * the order card itself, the order block. It reads the run from the store so
 * the rail and the decision page hero share one body.
 */
export function DossierBody({
  event,
  showOrders = true,
  orderSlot,
  titleId,
}: {
  event: EventRecord;
  showOrders?: boolean;
  orderSlot?: ReactNode;
  titleId?: string;
}) {
  const events = useSandbox((s) => s.events);
  const openDossier = useSandbox((s) => s.openDossier);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const openArchive = useSandbox((s) => s.openArchive);
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const play = useSandbox((s) => s.play);
  const level = useSandbox((s) => s.level);
  const day = useSandbox((s) => s.day);

  const ordered = events
    .filter((entry) => entry.level <= level && entry.day <= day)
    .sort((a, b) => a.day - b.day);
  const index = ordered.findIndex((entry) => eventKey(entry) === eventKey(event));
  const previous = index > 0 ? ordered[index - 1] : undefined;
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined;

  const open = (id: string): void => {
    const target = events.find((entry) => eventKey(entry) === id);
    openDossier(id);
    if (target?.patch) {
      selectPatch(target.patch);
      setLevel(levelForRegion(target.patch));
    }
  };

  const related = events
    .filter(
      (entry) =>
        entry.day <= day &&
        eventKey(entry) !== eventKey(event) &&
        (entry.patch === event.patch || entry.severity === event.severity),
    )
    .slice(-4)
    .reverse();

  // Topic only: a chapter name would tell the player where they are in a story
  // the run is not following.
  const breadcrumb = event.topic;
  // Turning points are marked in-world as priority traffic, not labelled as plot.
  const pivotal = (event.actions?.length ?? 0) > 0 || PIVOTAL_IDS.has(event.id);
  const place = event.patch
    ? (PATCH_TREE.nodes.get(event.patch)?.name ?? event.patch)
    : "aggregate";
  const meta = `D${event.day} · ${SEVERITY_META[event.severity].word} · ${place}${pivotal ? " · PRIORITY" : ""}`;
  const attribution = breadcrumb || event.attribution || undefined;
  const archiveEntry = event.archiveId ? archiveById(event.archiveId) : undefined;
  // One glyph per concept: a dossier that names the same pressure twice
  // marks it once, and the second row keeps its plain label.
  const seenConcepts = new Set<ResourceConcept>();

  return (
    <Dossier
      title={event.title}
      titleId={titleId}
      meta={meta}
      attribution={attribution}
      className={pivotal ? "border-l-2 border-primary/70 pl-2" : undefined}
      level={`LEVEL ${event.level}: ${LEVEL_LABEL[event.level] ?? "WORLD"}`}
    >
      {/* Pertinent read first: what happened, before any action or colour. */}
      <Prose text={event.body} />

      <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
        <span className="hud-meta text-foreground">Stakes</span>
        <span>{ASSESSMENT[event.severity]}.</span>
      </p>

      {orderSlot}
      {showOrders && <OrderCard event={event} />}

      {event.lore && (
        <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
          <span className="hud-meta hud-meta-sub">{"Assessment // SHD desk"}</span>
          <p className="border-l border-border/60 pl-2 font-data text-xs text-muted-foreground">
            {event.lore}
          </p>
        </div>
      )}

      {archiveEntry && (
        <TextLink
          kind="archive"
          className="w-full flex-wrap items-baseline gap-x-1 border border-border/60 px-2 py-1 font-display text-xs tracking-wide hover:border-primary/60"
          onClick={() => {
            closeDossier();
            openArchive(event.archiveId);
          }}
        >
          <span className="font-data">{event.archiveId}</span>
          <span className="text-muted-foreground">{archiveEntry.title}</span>
        </TextLink>
      )}

      {event.stats !== undefined && event.stats.length > 0 && (
        <div className="flex flex-col gap-1">
          {event.stats.map((stat) => {
            const concept = statConcept(stat.label);
            const first = concept !== null && !seenConcepts.has(concept);
            if (first) seenConcepts.add(concept);
            return (
              <StatLine
                key={stat.label}
                label={stat.label}
                value={stat.value}
                icon={first ? <ResourceGlyph concept={concept} /> : undefined}
              />
            );
          })}
        </div>
      )}

      {related.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            Related transmissions
          </span>
          {related.map((entry) => (
            <TextLink
              key={eventKey(entry)}
              kind="dossier"
              className="items-baseline gap-2 text-xs"
              onClick={() => open(eventKey(entry))}
            >
              <span className="font-data text-muted-foreground">D{entry.day}</span>
              <span className="font-display uppercase tracking-tight">{entry.title}</span>
            </TextLink>
          ))}
        </div>
      )}

      {/* One control bar, closing the reading column. */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-border/60 px-2 py-1">
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Previous event"
          disabled={!previous}
          onClick={() => previous && open(eventKey(previous))}
        >
          <ChevronLeft aria-hidden="true" /> Prev
        </BracketButton>
        {index >= 0 && (
          <span className="font-data text-xs tabular-nums text-muted-foreground">
            {index + 1} / {ordered.length}
          </span>
        )}
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Next event"
          disabled={!next}
          onClick={() => next && open(eventKey(next))}
        >
          Next <ChevronRight aria-hidden="true" />
        </BracketButton>
        <BracketButton
          size="sm"
          variant="bracket"
          className="ml-2"
          onClick={() => {
            closeDossier();
            play();
          }}
        >
          <Play aria-hidden="true" /> Resume
        </BracketButton>
        <BracketButton
          size="sm"
          variant="ghost"
          aria-label="Dismiss dossier"
          onClick={closeDossier}
        >
          <X aria-hidden="true" />
        </BracketButton>
      </div>
    </Dossier>
  );
}

/**
 * The open event's decision page: the full dossier readout with the order
 * card at full width beneath it. The shell gives it the wide centre-left
 * column; the map and status keep the context column.
 */
export function EventHero({ event }: { event: EventRecord }) {
  return (
    <div data-testid="event-hero" className="relative flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
        <div data-measure="read" className="flex w-full max-w-[72ch] flex-col text-sm">
          <NowBracket day={event.day} />
          <DossierBody
            event={event}
            showOrders={false}
            orderSlot={
              <section aria-label="Orders" data-testid="orders-block" className="flex flex-col">
                <OrderLadder event={event} />
                <IssueBar event={event} />
              </section>
            }
            titleId="decision-title"
          />
          <FileRecord />
          <EndingBeat />
        </div>
      </div>
    </div>
  );
}
