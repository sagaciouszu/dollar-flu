import { DayReportPage } from "@/components/command/DayReport";
import { ReturnPage } from "@/components/command/ReturnPage";
import { DecisionBank } from "@/components/dashboard/EventDossier";
import {
  Archive,
  ArrowRight,
  Biohazard,
  BookOpen,
  Map as MapIcon,
  Radio,
} from "@/components/shd/icons";
import { DocumentBody, Prose } from "@/components/shd/kit";
import { branchFor } from "@/data/threads";
import { previewDirective } from "@/lib/choice";
import { eventKey } from "@/lib/event-key";
import { levelForRegion } from "@/lib/regions";
import { archiveById } from "@/sim/model/archive";
import { hourOf } from "@/sim/time";
import type { EventRecord } from "@/sim/types";
import { PATCH_TREE, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";
import { pad2, pad3, qrCells, SEV_WORD, stampWord } from "./periodChrome";

function periodOf(day: number, hour: number): number {
  return day * 2 + (hour >= 12 ? 1 : 0) + 1;
}

function controlOf(event: EventRecord): string {
  const seed = event.instanceKey ?? event.id;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `SHD-${String(h % 100000).padStart(5, "0")}`;
}

function SheetHead({ event, day, hour }: { event: EventRecord; day: number; hour: number }) {
  const patch = event.patch ?? "US-NY-NYC";
  const place = PATCH_TREE.nodes.get(patch)?.name ?? patch;
  const archiveEntry = event.archiveId ? archiveById(event.archiveId) : undefined;
  const selectPatch = useSandbox((s) => s.selectPatch);
  const setLevel = useSandbox((s) => s.setLevel);
  const openArchive = useSandbox((s) => s.openArchive);
  const ctrl = event.archiveId ?? controlOf(event);
  return (
    <>
      <header className="op-sh-top">
        <div className="op-sh-agency">
          <Biohazard className="op-seal" aria-hidden="true" />
          <div className="a-txt">
            New York City Department of Health and Mental Hygiene
            <em>Incident Command · Situation Unit · Planning Section</em>
          </div>
        </div>
        <div className="op-sh-form">
          ICS 209
          <br />
          <b>SITUATION REPORT</b>
          <br />
          REV. 2026-03
        </div>
      </header>
      <div className="op-sh-idrow">
        <div className="id-l">
          <span>
            CTRL <b>{ctrl}</b>
          </span>
          <span>
            DAY <b>{pad3(day)}</b>
          </span>
          <span>
            PERIOD <b>{pad2(periodOf(day, hour))}</b>
          </span>
          <span>
            PATCH <b>{patch}</b>
          </span>
        </div>
        <div className="op-barcode" aria-hidden="true" />
        <div className="op-qr" aria-hidden="true">
          {qrCells(event.instanceKey ?? event.id)
            .map((cell, index) => ({ id: `qr-${index}`, cell }))
            .map(({ id, cell }) => (
              <i key={id} className={cell} />
            ))}
        </div>
      </div>
      <div className="op-stamp-row">
        <span className={`op-stamp sev-${event.severity}`}>
          <b>{stampWord(event.severity, false)}</b>
          <small>
            {SEV_WORD[event.severity]} · {event.attribution ?? "SHD desk"}
          </small>
        </span>
        <span className="op-sh-class">
          FOUO {"//"} SHD EYES {"//"} {place.toUpperCase()}
        </span>
      </div>
      <h1 className="op-sh-title hud-title text-xl" id="decision-title" tabIndex={-1}>
        {event.title}
      </h1>
      <div className="op-sh-meta">
        <span>
          <b>{event.topic ?? "SITUATION"}</b>
        </span>
        <span className="sep">/</span>
        <span>
          <Radio className="op-ico" aria-hidden="true" />
          {event.attribution ?? "SHD desk"}
        </span>
        <span className="sep">/</span>
        <span>
          <MapIcon className="op-ico" aria-hidden="true" />
          {place}
        </span>
        {event.archiveId && (
          <>
            <span className="sep">/</span>
            <span>
              <BookOpen className="op-ico" aria-hidden="true" />
              ARCHIVE {event.archiveId}
            </span>
          </>
        )}
      </div>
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
            {event.archiveId} · SHD ARCHIVE
          </button>
        )}
        {(event.related ?? []).map((id) => (
          <button type="button" key={id} onClick={() => openArchive(id)}>
            <BookOpen className="op-ico" aria-hidden="true" />
            {id}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            if (event.patch) {
              selectPatch(event.patch);
              setLevel(levelForRegion(event.patch));
            }
          }}
        >
          <MapIcon className="op-ico" aria-hidden="true" />
          PATCH {patch}
        </button>
      </div>
    </>
  );
}

function SheetFoot({ event }: { event: EventRecord }) {
  const config = useSandbox((s) => s.config);
  const actions = event.actions ?? [];
  const holds = actions.filter((id) => previewDirective(id, config).permanent).length;
  return (
    <>
      <div className="op-sh-sect">
        <b>2</b>Actions requested<span>SIGN BELOW</span>
      </div>
      <div className="op-annex">
        <div className="op-annex-head">
          <span>
            ORDER ANNEX · <b>ICS 204A</b>
          </span>
          <span>
            {actions.length} OPTIONS{holds > 0 ? ` · ${holds} HOLD` : ""}
          </span>
        </div>
        <DecisionBank event={event} />
      </div>
      <div className="op-sh-dist">
        <span>DIST</span>
        <span>
          <b>■</b> IC
        </span>
        <span>
          <b>■</b> OPS
        </span>
        <span>
          <b>■</b> PLN
        </span>
        <span>
          <b>□</b> LOG
        </span>
        <span>
          <b>□</b> FIN
        </span>
        <span>
          <b>□</b> PIO
        </span>
        <span>
          <b>□</b> SHD
        </span>
      </div>
      <div className="op-sh-foot">
        <span>ICS 209 (v.2026) · PAGE 1 OF 1</span>
        <span>PRINTER SITRM-HP-04 · COPIES 12</span>
        <span>SIGNED: SITUATION UNIT LEAD</span>
      </div>
    </>
  );
}

function ClearSheet() {
  const day = useSandbox((s) => s.day);
  const walk = useWatch((s) => s.walk);
  return (
    <div className="op-clear" data-testid="idle-bay">
      <Radio className="op-ico op-lg" aria-hidden="true" />
      <div className="op-lbl">Desk clear</div>
      <h1 className="op-sh-title">No open transmission</h1>
      <p className="op-sh-body">
        Day <b>{pad3(day)}</b> is quiet. The queue holds what is unanswered and the promises hold
        what is owed. Advance walks to the earliest of them.
      </p>
      <div className="op-signbar">
        <button className="op-btn primary" type="button" onClick={walk}>
          <ArrowRight className="op-ico" aria-hidden="true" />
          Advance
          <kbd className="op-kbd">SPACE</kbd>
        </button>
      </div>
    </div>
  );
}

/**
 * The receipt under the sheet: the order that was signed today, the promise it
 * opened, the return it names and what it precluded. It prints only while the
 * file is closed and the signature is today's, like a real receipt left on the
 * desk; the ledger keeps the rest.
 */
function Receipt() {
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
          <b>{pre.map((entry) => entry.title.toUpperCase()).join(" · ")}</b>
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
 * The file column: the printed form for the open transmission, the day report,
 * the return page, or the clear desk. The paper is the only bright surface in
 * the frame, so each page prints on it; the paper scope re-reads the app's
 * semantic tokens as ink so the real components keep their meaning.
 */
export function FileSheet() {
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const events = useSandbox((s) => s.events);
  const reportDay = useWatch((s) => s.reportDay);
  const view = useWatch((s) => s.view);
  const event = dossierEvent ? events.find((entry) => eventKey(entry) === dossierEvent) : undefined;
  const hour = event ? hourOf(event) : 0;
  return (
    <>
      {reportDay !== null ? (
        <article className="op-sheet op-paper-scope" data-readout="file">
          <DayReportPage day={reportDay} />
        </article>
      ) : view.kind === "return" ? (
        <article className="op-sheet op-paper-scope" data-readout="file">
          <ReturnPage returnKey={view.key} cause={view.cause} />
        </article>
      ) : event ? (
        <article className="op-sheet op-paper-scope" data-testid="event-hero" data-readout="file">
          <SheetHead event={event} day={event.day} hour={hour} />
          <SheetFoot event={event} />
        </article>
      ) : (
        <article className="op-sheet op-paper-scope" data-readout="file">
          <ClearSheet />
        </article>
      )}
      <Receipt />
    </>
  );
}
