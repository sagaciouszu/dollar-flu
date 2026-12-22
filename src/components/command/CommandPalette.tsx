import { useEffect, useMemo, useRef, useState } from "react";
import { TerminalDialog } from "@/components/shd/kit";
import { mergeArchiveUnlocks } from "@/lib/archive-unlocks";
import { visibleArchive } from "@/lib/archive-view";
import { previewDirective } from "@/lib/choice";
import { responseWindow } from "@/lib/deadline";
import { eventKey } from "@/lib/event-key";
import { directiveById } from "@/sim/directives";
import { activeKinds } from "@/sim/interventions";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";
import { PRESETS, type PresetId } from "@/sim/presets";
import { useArchiveActivated, useDarkZone, useSandbox } from "@/store/sandbox";
import { useWatch } from "@/store/watch";

interface PaletteItem {
  group: string;
  label: string;
  detail?: string;
  run: () => void;
}

/**
 * The command palette: one filter over every place the terminal can go - the
 * filed events, the activated archive entries and the presets - reached with
 * Cmd/Ctrl+K. Keyboard first: arrows move, Enter runs, Escape is the dialog's.
 * Sealed archive entries never enter it: only what the run has activated.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const events = useSandbox((s) => s.events);
  const openDossier = useSandbox((s) => s.openDossier);
  const closeDossier = useSandbox((s) => s.closeDossier);
  const openArchive = useSandbox((s) => s.openArchive);
  const openBriefing = useSandbox((s) => s.openBriefing);
  const openVerdict = useSandbox((s) => s.openVerdict);
  const applyPreset = useSandbox((s) => s.applyPreset);
  const issueDirective = useSandbox((s) => s.issueDirective);
  const selectOrder = useSandbox((s) => s.selectOrder);
  const dossierEvent = useSandbox((s) => s.dossierEvent);
  const resolutions = useSandbox((s) => s.resolutions);
  const config = useSandbox((s) => s.config);
  const playing = useSandbox((s) => s.playing);
  const runEnd = useSandbox((s) => s.runEnd);
  const activated = useArchiveActivated();
  const darkZone = useDarkZone();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setOpen((current) => !current);
      setQuery("");
      setActive(0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const archive = visibleArchive(ARCHIVE_ENTRIES, mergeArchiveUnlocks(activated));
    const open = dossierEvent
      ? events.find((entry) => eventKey(entry) === dossierEvent)
      : undefined;
    const openUnissued =
      open !== undefined && !resolutions.some((entry) => entry.eventId === open.id);
    // Mirror the issue path's refusals (runStore issueDirective): the palette
    // must never offer an order the file would silently refuse.
    const canIssue = (id: Parameters<typeof previewDirective>[0]): boolean => {
      if (!open) return false;
      const state = useSandbox.getState();
      if (open.level === 0) return false;
      if (state.day < state.engine.day) return false;
      if (responseWindow(open.day, open.deadlineDays, state.day)?.closed) return false;
      const preview = previewDirective(id, state.config, darkZone);
      return (
        preview.disabledReason === null &&
        !(
          preview.permanent &&
          activeKinds(state.config, state.day).includes(directiveById(id).intervention.kind)
        )
      );
    };
    // The run's own actions: the clock, the desk's pages, and the open file's
    // orders. A standing order is only ever selected here - the hold ritual in
    // the file is the one way to commit an irreversible order.
    const runActions: PaletteItem[] = [
      ...(openUnissued
        ? []
        : [
            {
              group: "RUN",
              label: "Advance to the next file",
              detail: "space",
              run: () => useWatch.getState().walk(),
            },
            {
              group: "RUN",
              label: playing ? "Hold the clock" : "Resume the clock",
              // Space holds a running clock; it walks when none is running,
              // which is why only the hold advertises the key.
              detail: playing ? "space" : "no key",
              run: () => {
                const state = useSandbox.getState();
                if (state.playing) state.hold();
                else state.play();
              },
            },
          ]),
      { group: "RUN", label: "Field briefing", detail: "read once", run: openBriefing },
      { group: "RUN", label: "Archive", detail: "the codex", run: () => openArchive() },
      ...(runEnd !== null
        ? [{ group: "RUN", label: "Run verdict", detail: "after-action", run: openVerdict }]
        : []),
      ...(openUnissued
        ? (open?.actions ?? [])
            .filter((id) => canIssue(id))
            .map((id) => {
              const preview = previewDirective(id, config, darkZone);
              return {
                group: "ORDERS",
                label: preview.permanent
                  ? `Hold to issue · ${preview.label}`
                  : `Issue · ${preview.label}`,
                detail: preview.permanent ? "standing" : "measure",
                run: () => {
                  if (!open) return;
                  if (preview.permanent) {
                    openDossier(eventKey(open));
                    selectOrder(id);
                    return;
                  }
                  closeDossier();
                  issueDirective(id, {
                    eventId: open.id,
                    level: open.level,
                    patch: open.patch,
                    day: open.day,
                    deadlineDays: open.deadlineDays,
                  });
                },
              };
            })
        : []),
    ];
    return [
      ...runActions,
      ...events.map((event) => ({
        group: "FILES",
        label: event.title,
        detail: event.severity,
        run: () => openDossier(eventKey(event)),
      })),
      ...archive.map((entry) => ({
        group: "ARCHIVE",
        label: entry.title,
        detail: entry.id,
        run: () => openArchive(entry.id),
      })),
      ...(Object.keys(PRESETS) as PresetId[]).map((id) => ({
        group: "PRESETS",
        label: id,
        detail: "restart from this preset",
        run: () => applyPreset(id),
      })),
    ];
  }, [
    events,
    activated,
    openDossier,
    closeDossier,
    openArchive,
    openBriefing,
    openVerdict,
    applyPreset,
    issueDirective,
    selectOrder,
    dossierEvent,
    resolutions,
    config,
    darkZone,
    playing,
    runEnd,
  ]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      (item.group + " " + item.label + " " + (item.detail ?? "")).toLowerCase().includes(needle),
    );
  }, [items, query]);

  // Reset the highlight when the filter changes; the dep is the intent, not a read.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetting on query is the point
  useEffect(() => setActive(0), [query]);

  // The filter takes focus when the palette opens, without the autoFocus attribute.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const choose = (item?: PaletteItem) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <TerminalDialog
      open={open}
      onOpenChange={setOpen}
      title="COMMAND"
      subtitle="Every place the terminal can go"
      footer={<span className="hud-meta">ENTER RUN · ESC CLOSE</span>}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, filtered.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(filtered[active]);
            }
          }}
          aria-label="Command filter"
          placeholder="Filter files, archive, presets"
          className="hud-title w-full border border-border bg-transparent px-2 py-1.5 text-sm outline-none focus-visible:border-primary"
        />
        <ul className="flex max-h-[50vh] flex-col overflow-y-auto">
          {filtered.length === 0 && (
            <li className="hud-meta py-3 text-muted-foreground">NO MATCH</li>
          )}
          {filtered.map((item, index) => (
            <li key={item.group + "/" + item.label}>
              {(index === 0 || filtered[index - 1].group !== item.group) && (
                <p className="hud-meta hud-meta-sub pt-2 pb-1">{item.group}</p>
              )}
              <button
                type="button"
                onClick={() => choose(item)}
                onMouseEnter={() => setActive(index)}
                aria-current={index === active}
                className={`flex w-full items-baseline justify-between gap-3 border-b border-border/60 px-2 py-1.5 text-left text-sm ${index === active ? "bg-primary/10 text-foreground" : "text-muted-foreground"}`}
              >
                <span className="truncate">{item.label}</span>
                {item.detail && <span className="hud-meta shrink-0">{item.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </TerminalDialog>
  );
}
