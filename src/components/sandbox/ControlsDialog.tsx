import { useState } from "react";
import { ControlTabs } from "@/components/sandbox/ControlTabs";
import { SlidersHorizontal } from "@/components/shd/icons";
import { BracketButton, SegmentedBool, SettingRow, TerminalDialog } from "@/components/shd/kit";
import { setMuted } from "@/lib/audio";
import {
  applyTextScale,
  type DeskLineMode,
  loadDeskLineMode,
  loadInterruptBudget,
  loadMuted,
  loadTextScale,
  saveDeskLineMode,
  saveInterruptBudget,
  saveMuted,
  saveTextScale,
  type TextScale,
} from "@/lib/settings";
import type { InterruptBudget, TriageCategory } from "@/lib/triage";
import { useSandbox } from "@/store/sandbox";

interface InterruptRow {
  id: TriageCategory;
  label: string;
  hint: string;
}

/** Every interruption category in the budget's own order. */
const INTERRUPT_ROWS: InterruptRow[] = [
  { id: "decision", label: "Decisions", hint: "Arrivals that need an order" },
  {
    id: "collapse",
    label: "Collapse",
    hint: "Always interrupts. A collapse cannot wait in the queue.",
  },
  { id: "capacity", label: "Capacity", hint: "Hospitals, beds and load" },
  { id: "trust", label: "Trust", hint: "Confidence and unrest" },
  { id: "money", label: "Money", hint: "The banknote seed and the banks" },
  { id: "travel", label: "Travel", hint: "Borders and movement" },
  { id: "lore", label: "Lore", hint: "Archive and colour" },
];

/**
 * The interruption budget: which arrival categories may hold the clock and
 * open the dossier, plus the auto-pause switch for the whole autoplay loop.
 * Toggles persist immediately; collapse is the run's condition, so its row is
 * locked on and says why.
 */
export function InterruptSettings() {
  const autoPause = useSandbox((s) => s.autoPause);
  const setAutoPause = useSandbox((s) => s.setAutoPause);
  const autoAdvance = useSandbox((s) => s.autoAdvance);
  const setAutoAdvance = useSandbox((s) => s.setAutoAdvance);
  const [budget, setBudget] = useState<InterruptBudget>(() => loadInterruptBudget());

  const update = (category: TriageCategory, value: boolean): void => {
    const next = { ...budget, [category]: value };
    setBudget(next);
    saveInterruptBudget(next);
    // Mounted rails read the saved budget; bump so their lists refresh now.
    useSandbox.getState().bumpBudget();
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="hud-meta">Interruption budget</span>
      <p className="text-xs text-muted-foreground">
        Interrupt-tier arrivals hold the clock and open the dossier; queued arrivals wait in the
        inbox.
      </p>
      <div className="flex flex-col">
        <SettingRow label="Auto-pause" hint="Hold autoplay when an interrupt arrives">
          <SegmentedBool aria-label="Auto-pause" value={autoPause} onChange={setAutoPause} />
        </SettingRow>
        <SettingRow label="Auto-advance" hint="Resolve one day after an order or a hold">
          <SegmentedBool aria-label="Auto-advance" value={autoAdvance} onChange={setAutoAdvance} />
        </SettingRow>
        {INTERRUPT_ROWS.map((row) =>
          row.id === "collapse" ? (
            <SettingRow key={row.id} label={row.label} hint={row.hint}>
              <SegmentedBool
                aria-label="Collapse interruptions"
                value
                onChange={() => {}}
                disabled
              />
            </SettingRow>
          ) : (
            <SettingRow key={row.id} label={row.label} hint={row.hint}>
              <SegmentedBool
                aria-label={`${row.label} interruptions`}
                value={budget[row.id]}
                onChange={(value) => update(row.id, value)}
              />
            </SettingRow>
          ),
        )}
      </div>
    </div>
  );
}

const TEXT_SCALE_OPTIONS: Array<{ id: TextScale; label: string }> = [
  { id: "default", label: "100%" },
  { id: "large", label: "112.5%" },
  { id: "larger", label: "125%" },
];

/**
 * The legibility step: a persisted text scale applied to the document root.
 * Only type grows; spacing, icons and the board breakpoints stay put, so the
 * layout is the same at every step and the 12px floor only moves upward.
 */
const DESK_LINE_OPTIONS: Array<{ id: DeskLineMode; label: string }> = [
  { id: "both", label: "Both" },
  { id: "words", label: "Words" },
  { id: "marks", label: "Marks" },
];

export function DisplaySettings() {
  const [scale, setScale] = useState<TextScale>(() => loadTextScale());
  const [deskMode, setDeskMode] = useState<DeskLineMode>(() => loadDeskLineMode());
  const choose = (next: TextScale): void => {
    setScale(next);
    saveTextScale(next);
    applyTextScale(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="hud-meta">Display</span>
      <div className="flex flex-col">
        <SettingRow
          label="Text scale"
          hint="Enlarge every label and body size; the board keeps its widths"
        >
          <fieldset aria-label="Text scale" className="m-0 flex items-center gap-1 border-0 p-0">
            {TEXT_SCALE_OPTIONS.map((option) => (
              <BracketButton
                key={option.id}
                type="button"
                size="sm"
                variant={scale === option.id ? "bracket" : "ghost"}
                aria-pressed={scale === option.id}
                className={scale === option.id ? "text-primary" : "text-muted-foreground"}
                onClick={() => choose(option.id)}
              >
                {option.label}
              </BracketButton>
            ))}
          </fieldset>
        </SettingRow>
        <SettingRow
          label="Desk lines"
          hint="Queue, promises and archive named by marks, words, or both"
        >
          <fieldset aria-label="Desk lines" className="m-0 flex items-center gap-1 border-0 p-0">
            {DESK_LINE_OPTIONS.map((option) => (
              <BracketButton
                key={option.id}
                type="button"
                size="sm"
                variant={deskMode === option.id ? "bracket" : "ghost"}
                aria-pressed={deskMode === option.id}
                className={deskMode === option.id ? "text-primary" : "text-muted-foreground"}
                onClick={() => {
                  setDeskMode(option.id);
                  saveDeskLineMode(option.id);
                }}
              >
                {option.label}
              </BracketButton>
            ))}
          </fieldset>
        </SettingRow>
      </div>
    </div>
  );
}

/** The sound switch: one persisted preference over the synthesized cue set. */
export function SoundSettings() {
  const [soundOn, setSoundOn] = useState(() => !loadMuted());
  return (
    <div className="flex flex-col gap-2">
      <span className="hud-meta">Sound</span>
      <div className="flex flex-col">
        <SettingRow label="Sound cues" hint="Short terminal tones for steps, alerts and orders">
          <SegmentedBool
            aria-label="Sound cues"
            value={soundOn}
            onChange={(value) => {
              setSoundOn(value);
              saveMuted(!value);
              setMuted(!value);
            }}
          />
        </SettingRow>
      </div>
    </div>
  );
}

export function ControlsDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <BracketButton
        variant="ghost"
        size="sm"
        aria-label="Sandbox settings"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="hidden sm:inline">Settings</span>
      </BracketButton>
      <TerminalDialog
        open={open}
        onOpenChange={setOpen}
        title="SANDBOX SETTINGS"
        subtitle="Outbreak parameters, agency response, display, sound, interruptions and share seeds"
      >
        <p className="hud-secondary">
          Changing the outbreak parameters, trust or adherence restarts the run from day 0.
        </p>
        <ControlTabs />
        <div className="h-px bg-border" aria-hidden="true" />
        <div className="flex flex-col gap-4">
          <DisplaySettings />
          <SoundSettings />
          <InterruptSettings />
        </div>
      </TerminalDialog>
    </>
  );
}
