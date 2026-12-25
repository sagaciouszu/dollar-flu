import type { ReactNode } from "react";
import { useSlips } from "@/components/command/AgingTray";
import { useFileNav } from "@/components/command/useFileNav";
import { ChevronLeft, ChevronRight, Play, X } from "@/components/shd/icons";
import {
  BracketButton,
  DocumentBody,
  Dossier,
  Prose,
  StatLine,
  TextLink,
} from "@/components/shd/kit";
import { SEVERITY_META } from "@/components/shd/kit/TransmissionFeed";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { type ResourceConcept, ResourceGlyph, statConcept } from "@/lib/resource-glyphs";
import { shiftTime } from "@/lib/shift";
import { activeFlags, isReturnPrecluded } from "@/lib/threads";
import { archiveById } from "@/sim/model/archive";
import { hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { EndingBeat, FileRecord, IssueBar, NowBracket, OrderLadder } from "./LiveBeat";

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
  showStats = true,
  showRelated = true,
  showArchive = true,
  orderSlot,
  titleId,
}: {
  event: EventRecord;
  showOrders?: boolean;
  showStats?: boolean;
  showRelated?: boolean;
  showArchive?: boolean;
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
      {event.document ? (
        <DocumentBody kind={event.document} text={event.body} />
      ) : (
        <Prose text={event.body} />
      )}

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

      {showArchive && archiveEntry && (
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

      {showStats && event.stats !== undefined && event.stats.length > 0 && (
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

      {showRelated && related.length > 0 && (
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
 * The evidence plate: what the desk can prove about the open slip - the filed
 * figures, the real archive entry, where it happened, the ids it touches and
 * the stamp. It never repeats the page; it is the facing recto of the file.
 */
function EvidencePlate({ event }: { event: EventRecord }) {
  const day = useSandbox((s) => s.day);
  const archiveEntry = event.archiveId ? archiveById(event.archiveId) : undefined;
  const place = event.patch
    ? (PATCH_TREE.nodes.get(event.patch)?.name ?? event.patch)
    : "aggregate";
  const window = responseWindow(event.day, event.deadlineDays, day);
  return (
    <div data-testid="evidence-plate" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1.5 font-data text-xs tracking-[0.1em] text-muted-foreground">
        <span>EVIDENCE</span>
        <span>{event.archiveId ?? "UNFILED"}</span>
      </div>
      {event.stats !== undefined && event.stats.length > 0 && (
        <section aria-label="Field figures">
          <h3 className="mb-1 border-b border-border pb-0.5 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
            Field figures
          </h3>
          <dl className="flex flex-col">
            {event.stats.map((stat) => (
              <div
                key={stat.label}
                className="flex items-baseline justify-between gap-3 border-b border-border/60 py-1"
              >
                <dt className="font-data text-xs tracking-[0.08em] text-muted-foreground uppercase">
                  {stat.label}
                </dt>
                <dd className="font-data text-sm tabular-nums text-foreground">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {archiveEntry && (
        <section aria-label="Archive entry" className="arch">
          <h3 className="mb-1 border-b border-border pb-0.5 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
            Archive
          </h3>
          <h4 className="font-sans text-sm leading-snug font-medium">{archiveEntry.title}</h4>
          <p className="mt-0.5 font-data text-xs tracking-[0.04em] text-muted-foreground">
            {archiveEntry.id} · {archiveEntry.register.toUpperCase()}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {archiveEntry.body}
          </p>
        </section>
      )}
      <section aria-label="Location">
        <h3 className="mb-1 border-b border-border pb-0.5 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
          Location
        </h3>
        <p className="font-data text-xs text-foreground">{place}</p>
        <p className="font-data text-xs text-muted-foreground">
          {event.patch ?? "US aggregate"} · LEVEL {event.level}
        </p>
      </section>
      {event.related !== undefined && event.related.length > 0 && (
        <section aria-label="Related ids">
          <h3 className="mb-1 border-b border-border pb-0.5 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
            Related
          </h3>
          <ul className="flex flex-wrap gap-1">
            {event.related.map((id) => (
              <li
                key={id}
                className="border border-border px-1.5 py-0.5 font-data text-xs text-muted-foreground"
              >
                {id}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Response window">
        <h3 className="mb-1 border-b border-border pb-0.5 font-display text-xs tracking-[0.16em] text-muted-foreground uppercase">
          Window
        </h3>
        <p className="font-data text-xs text-foreground">
          {window === null
            ? "OPEN · NO DEADLINE"
            : window.closed
              ? `PAST D${window.deadlineDay}`
              : `ORDER BY D${window.deadlineDay}`}
        </p>
        <p className="font-data text-xs text-muted-foreground">
          RECEIVED D{event.day} · {shiftTime(event.day, hourOf(event))}
        </p>
      </section>
      <div
        aria-hidden="true"
        className="mt-2 inline-block self-start border border-border px-1.5 py-1 font-data text-xs tracking-[0.08em] text-muted-foreground"
        style={{ transform: "rotate(-2deg)" }}
      >
        FILED D{day} · {shiftTime(day, hourOf(event))} · SHD-ISAC
      </div>
    </div>
  );
}

/**
 * The memo: the issued order's echo, clipped to its stamp, with the returns
 * still ahead of the run. Its promise is on the wall in the rail.
 */
export function ResolutionMemo({
  resolution,
  returns,
}: {
  resolution: { kind: string; label: string; day: number };
  returns: readonly { id: string; title: string; dueDay: number }[];
}) {
  return (
    <section
      data-testid="resolution-memo"
      aria-label="Memo clipped to the stamp"
      className="relative mx-3 mb-3 flex flex-col gap-1 border border-border border-l-2 border-l-primary bg-foreground/[0.018] px-3 py-2"
    >
      <div className="flex items-baseline justify-between gap-2 font-data text-xs tracking-[0.08em] text-primary">
        <span>MEMO · CLIPPED TO THE STAMP</span>
        <span className="text-muted-foreground">ISAC</span>
      </div>
      <h3 className="font-sans text-sm font-medium">
        {resolution.kind === "hold" ? "HELD" : "ISSUED"} · {resolution.label.toUpperCase()}
      </h3>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Stamped D{resolution.day}. The order is in force; the desk keeps the file open until the
        return.
      </p>
      {returns.length > 0 && (
        <details className="font-data text-xs">
          <summary className="cursor-pointer tracking-[0.08em] text-muted-foreground">
            SCHEDULED RETURN · {returns.length}
          </summary>
          <ul className="mt-1 flex flex-col gap-0.5 border-t border-dotted border-border pt-1">
            {returns.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-foreground">RETURN SCHEDULED</span>
                <span className="shrink-0 text-muted-foreground">D{entry.dueDay}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="border-t border-border pt-1 font-data text-xs tracking-[0.04em] text-muted-foreground">
        PROMISE ON THE WALL · THE RAIL KEEPS IT
      </p>
    </section>
  );
}

/**
 * The readout bay: the bay head, the bound file (page verso, evidence recto),
 * the order bank docked above the issue bar, and the memo once an order is
 * stamped. The page is the work; the dock keeps the decision in view.
 */
export function EventHero({
  event,
  showDecisions = true,
}: {
  event: EventRecord;
  /** The board composes the decision bank as its own slot; a whole bay keeps it inline. */
  showDecisions?: boolean;
}) {
  const day = useSandbox((s) => s.day);
  const events = useSandbox((s) => s.events);
  const slips = useSlips();
  const nav = useFileNav();
  const queue = slips.filter((slip) => slip.disposition !== "ISSUED").length;
  const index = events
    .filter((entry) => entry.day <= day && entry.level <= event.level)
    .sort((a, b) => a.day - b.day)
    .findIndex((entry) => eventKey(entry) === eventKey(event));
  const place = event.patch
    ? (PATCH_TREE.nodes.get(event.patch)?.name ?? event.patch)
    : "AGGREGATE";
  return (
    <div data-testid="event-hero" data-readout="file" className="bay flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-2.5 border-b border-border bg-card px-3 py-1.5 font-data text-xs tracking-[0.06em] text-muted-foreground">
        <span className="hud-meta">TRANSMISSION</span>
        {nav.behind && (
          <BracketButton
            size="sm"
            variant="bracket"
            onClick={nav.returnToLive}
            aria-label="Return to the live file"
          >
            NOW
          </BracketButton>
        )}
        <span className="ml-auto hud-meta">
          QUEUE <b className="font-normal text-foreground">{queue}</b>
        </span>
      </div>
      <div className="bay-page">
        <article className="bay-verso" data-measure="read">
          <NowBracket day={event.day} hour={hourOf(event)} />
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 border-b border-border pb-1.5 font-data text-xs tracking-[0.06em] text-muted-foreground">
            <span className="min-w-0 truncate">
              {`SLIP ${String(index + 1).padStart(3, "0")} · ${place.toUpperCase()} · ${(event.voice ?? "isac").toUpperCase()}`}
            </span>
            <span className={SEVERITY_META[event.severity].text}>
              {SEVERITY_META[event.severity].glyph} {SEVERITY_META[event.severity].word}
            </span>
          </div>
          <DossierBody
            event={event}
            showOrders={false}
            showStats={false}
            showRelated={false}
            showArchive={false}
            titleId="decision-title"
          />
          <FileRecord />
          <EndingBeat />
        </article>
        <aside className="bay-recto" aria-label="Evidence">
          <EvidencePlate event={event} />
        </aside>
      </div>
      {showDecisions && <DecisionBank event={event} />}
    </div>
  );
}

/**
 * The decision bank for one file: the issued memo, the order ladder with its
 * telegraph and the issue control. At board width it opens the right rail; on
 * narrower screens it follows the file, with the issue control pinned.
 */
export function DecisionBank({ event }: { event: EventRecord }) {
  const resolutions = useSandbox((s) => s.resolutions);
  const threads = useSandbox((s) => s.threads);
  const day = useSandbox((s) => s.day);
  const resolution = resolutions.find((entry) => entry.eventId === event.id);
  const active = new Set(activeFlags(threads, day).map((entry) => entry.id));
  // A return whose gate is closed is not ahead: the memo lists no day for it.
  const returns = threads.scheduled
    .filter((entry) => entry.dueDay >= day && !isReturnPrecluded(entry, active))
    .slice(0, 4);
  return (
    <div data-decisions className="flex min-w-0 flex-col">
      {resolution !== undefined && <ResolutionMemo resolution={resolution} returns={returns} />}
      <section
        aria-label="Orders"
        data-testid="orders-block"
        data-readout="orders"
        className="flex flex-col"
      >
        <OrderLadder event={event} />
      </section>
      <div className="bay-issue wl-issue-slot">
        <IssueBar event={event} />
      </div>
    </div>
  );
}
