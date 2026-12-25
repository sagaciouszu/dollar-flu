import { Dialog } from "@base-ui/react/dialog";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ReturnPage } from "@/components/command/ReturnPage";
import { DecisionBank } from "@/components/dashboard/EventDossier";
import { IssueBar } from "@/components/dashboard/LiveBeat";
import { Archive, BookOpen } from "@/components/shd/icons";
import { DocumentBody, Prose } from "@/components/shd/kit";
import { branchFor } from "@/data/threads";
import { loadArchiveUnlocks } from "@/lib/archive-unlocks";
import { previewDirective } from "@/lib/choice";
import { eventKey } from "@/lib/event-key";
import { useMediaQuery } from "@/lib/use-media-query";
import { archiveById } from "@/sim/model/archive";
import { hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";
import { PATCH_TREE, useArchiveActivated, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { pad2, pad3, SEV_GLYPH, SEV_WORD } from "./periodChrome";

function periodOf(day: number, hour: number): number {
  return day * 2 + (hour >= 12 ? 1 : 0) + 1;
}

function controlOf(event: EventRecord): string {
  const seed = event.instanceKey ?? event.id;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `SHD-${String(h % 100000).padStart(5, "0")}`;
}

function SheetHead({ event }: { event: EventRecord }) {
  const patch = event.patch ?? "US-NY-NYC";
  const place = PATCH_TREE.nodes.get(patch)?.name ?? patch;
  const archiveEntry = event.archiveId ? archiveById(event.archiveId) : undefined;
  const openArchive = useSandbox((s) => s.openArchive);
  // Only entries the codex can actually show get a link: the archive lists
  // what this run filed plus what earlier runs unlocked, and a link to
  // anything else silently lands on the index's first entry.
  const activated = useArchiveActivated();
  const saved = loadArchiveUnlocks();
  const related = (event.related ?? []).filter((id) => activated.has(id) || saved.has(id));
  const ctrl = event.archiveId ?? controlOf(event);
  const filed = `D${pad3(event.day)} · ${pad2(hourOf(event))}:00`;
  return (
    <>
      <header className="op-sh-top">
        <span className="op-sh-mark" aria-hidden="true">
          ▸
        </span>
        <h1 className="op-sh-title" id="decision-title" tabIndex={-1}>
          {event.title}
        </h1>
        <span className="op-sh-rule" aria-hidden="true" />
        <span className="op-sh-sev" data-sev={event.severity}>
          <i aria-hidden="true">{SEV_GLYPH[event.severity]}</i>
          {SEV_WORD[event.severity]}
        </span>
      </header>
      <p className="op-sh-ident">
        {event.attribution ?? "SHD desk"} · {filed} · {place}
      </p>
      <dl className="op-sh-fields">
        {event.attribution && (
          <div>
            <dt>SOURCE</dt>
            <dd>{event.attribution}</dd>
          </div>
        )}
        <div>
          <dt>FILED</dt>
          <dd>{filed}</dd>
        </div>
        <div>
          <dt>PATCH</dt>
          <dd>{place}</dd>
        </div>
        <div>
          <dt>CONTROL</dt>
          <dd>{ctrl}</dd>
        </div>
      </dl>
      <div className="op-sh-body">
        {event.document ? (
          <DocumentBody kind={event.document} text={event.body} />
        ) : (
          <Prose text={event.body} />
        )}
      </div>
      {event.stats && event.stats.length > 0 && (
        <div className="op-sh-stats">
          {event.stats.map((stat) => (
            <div className="op-sh-stat" key={stat.label}>
              <div className="k">{stat.label}</div>
              <div className="v">{stat.value}</div>
            </div>
          ))}
        </div>
      )}
      {event.lore && (
        <blockquote className="op-sh-lore">
          {event.lore}
          <span className="attr">ASSESSMENT {"//"} SHD DESK</span>
        </blockquote>
      )}
      <div className="op-sh-links">
        {archiveEntry && (
          <button type="button" onClick={() => openArchive(event.archiveId)}>
            <Archive className="op-ico" aria-hidden="true" />
            Read the archive entry
          </button>
        )}
        {related.map((id) => (
          <button type="button" key={id} onClick={() => openArchive(id)}>
            <BookOpen className="op-ico" aria-hidden="true" />
            Read the related file
          </button>
        ))}
      </div>
    </>
  );
}

/** The phone breakpoint the thumb sheet serves; the board keeps the bank inline. */
const PHONE_QUERY = "(max-width: 480px), (pointer: coarse) and (max-height: 500px)";

/**
 * The order bank: inline on the board, and on a phone the ladder opens as a
 * bottom sheet from the thumb while the issue bar stays pinned under it. A
 * resolved or read-only file keeps the inline bank, which has nothing to pick.
 */
function PhoneOrderBank({ event }: { event: EventRecord }) {
  const phone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(false);
  const resolutions = useSandbox((s) => s.resolutions);
  const resolved = resolutions.some((entry) => entry.eventId === event.id);
  const actions = event.actions ?? [];
  if (!phone || resolved || actions.length === 0) {
    return (
      <div className="op-annex">
        <DecisionBank event={event} />
      </div>
    );
  }
  return (
    <>
      <div className="op-annex">
        <button type="button" className="order-sheet-trigger" onClick={() => setOpen(true)}>
          <span>Orders</span>
          <span className="count">{actions.length} OPTIONS</span>
          <span aria-hidden="true">▴</span>
        </button>
      </div>
      {/* While the sheet is open its own issue bar is the only one. */}
      {!open && <IssueSlot event={event} />}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="kit-anim-fade-in fixed inset-0 z-50 bg-black/40 supports-backdrop-filter:backdrop-blur-xs" />
          <Dialog.Popup className="kit-anim-fade-in fixed inset-x-0 bottom-0 z-50 flex max-h-[72dvh] flex-col border-t border-border bg-card text-sm outline-none">
            <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
              <Dialog.Title className="hud-meta text-foreground">ORDERS</Dialog.Title>
              <Dialog.Close className="ml-auto min-h-6 border border-border px-2 font-data text-xs tracking-widest uppercase hover:border-primary">
                Close
              </Dialog.Close>
            </div>
            <div className="order-sheet-bank min-h-0 overflow-y-auto px-3">
              <DecisionBank event={event} />
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/**
 * The pinned issue bar. It portals into the dock when the dock exists, so the
 * file sheet's entrance wipe (a clip-path animation) cannot clip or re-anchor
 * a viewport-fixed bar; rendered alone it stays where it is.
 */
function IssueSlot({ event }: { event: EventRecord }) {
  const slot = (
    <div className="bay-issue wl-issue-slot">
      <IssueBar event={event} />
    </div>
  );
  const dock = typeof document === "undefined" ? null : document.getElementById("file");
  return dock ? createPortal(slot, dock) : slot;
}

function SheetFoot({ event }: { event: EventRecord }) {
  const config = useSandbox((s) => s.config);
  const actions = event.actions ?? [];
  const holds = actions.filter((id) => previewDirective(id, config).permanent).length;
  const ctrl = event.archiveId ?? controlOf(event);
  return (
    <>
      <div className="op-sh-sect">
        Orders requested
        <span>
          {actions.length} OPTIONS{holds > 0 ? ` · ${holds} HOLD` : ""}
        </span>
      </div>
      <PhoneOrderBank event={event} />
      <p className="op-sh-class">
        FOUO {"//"} SHD EYES · {ctrl}
        <span className="op-sh-end">END OF FILE</span>
      </p>
    </>
  );
}

/**
 * The receipt under the sheet: the order that was signed today, the promise it
 * opened, the return it names and what it precluded. It prints only while the
 * file is closed and the signature is today's, like a real receipt left on the
 * desk; the ledger keeps the rest.
 */
export function Receipt() {
  const resolutions = useSandbox((s) => s.resolutions);
  const events = useSandbox((s) => s.events);
  const threads = useSandbox((s) => s.threads);
  const config = useSandbox((s) => s.config);
  const day = useSandbox((s) => s.day);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const last = resolutions[resolutions.length - 1];
  if (!last || last.day !== day || dossierEvent !== null) return null;
  const event = events.find((entry) => entry.id === last.eventId);
  const branch = last.kind === "order" ? branchFor(last.directiveId, config.seed) : undefined;
  const promised = branch
    ? threads.scheduled.filter((entry) => entry.flagId === branch.flagId)
    : [];
  const first = promised[0];
  const pre = branch
    ? threads.scheduled.filter((entry) => entry.excludesFlag === branch.flagId)
    : [];
  return (
    <div className="op-receipt" role="status">
      <div className="op-r-top">
        <span>DOHMH SITUATION UNIT · ORDER RECEIPT</span>
        <span>
          D{pad3(day)} · PERIOD {pad2(periodOf(day, 0))}
        </span>
      </div>
      <div className="op-r-stamp">{last.kind === "order" ? "Issued" : "Held"}</div>
      <div className="op-r-row">
        <span>ORDER</span>
        <b>{last.kind === "order" ? last.label.toUpperCase() : "HELD · NO ORDER"}</b>
      </div>
      <div className="op-r-row">
        <span>FILE</span>
        <b>
          {event?.archiveId ?? last.eventId} · {event?.patch ?? "US-NY-NYC"}
        </b>
      </div>
      <div className="op-r-row">
        <span>PROMISE</span>
        <b>{first?.title ?? "NO RETURN SCHEDULED"}</b>
      </div>
      <div className="op-r-row">
        <span>RETURN</span>
        <b>{first ? `D${pad3(first.dueDay)} · ${hourOf(first)}:00 · DOCUMENT` : "· LEDGER"}</b>
      </div>
      {pre.length > 0 && (
        <div className="op-r-row">
          <span>PRECLUDES</span>
          <b>{`${pre.length} SCHEDULED RETURN${pre.length === 1 ? "" : "S"}`}</b>
        </div>
      )}
      <div className="op-r-row">
        <span>SIGNED</span>
        <b>SITUATION UNIT LEAD / ISAC</b>
      </div>
    </div>
  );
}

/**
 * The file column: the readout for the open transmission or the return page.
 * Both print on the terminal ground through the app's semantic tokens, so the
 * real components keep their meaning.
 */
export function FileSheet() {
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const view = useWatch((s) => s.view);
  const event = dossierEvent ? events.find((entry) => eventKey(entry) === dossierEvent) : undefined;
  return (
    <>
      {view.kind === "return" ? (
        <article className="op-sheet" data-readout="file">
          <ReturnPage returnKey={view.key} cause={view.cause} />
        </article>
      ) : event ? (
        <article className="op-sheet" data-testid="event-hero" data-readout="file">
          <SheetHead event={event} />
          <SheetFoot event={event} />
        </article>
      ) : null}
      <Receipt />
    </>
  );
}
