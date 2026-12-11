import { Archive, MoreHorizontal, Pause, Play, SkipForward } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AboutDialog } from "@/components/sandbox/AboutDialog";
import { ControlsDialog } from "@/components/sandbox/ControlsDialog";
import { DebugDialog } from "@/components/sandbox/DebugDialog";
import { BracketButton, CommandBar, StatusTag } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { appConfig } from "@/config/app";
import { type Speed, useSandbox } from "@/store/sandbox";

const SPEEDS: Speed[] = [1, 4, 16, 64];

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function dateFor(startDate: string, day: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return dateFormatter.format(date);
}

function ShdMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-7 text-primary"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7L12 2.5Z" />
      <path d="M12 6.5 17 9.3v5.4L12 17.5 7 14.7V9.3L12 6.5Z" strokeWidth={0.8} />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

const HINT_KEY = "dollar-flu:controls-hint";

/** One-time callout pointing at the controls; auto-dismisses and stays dismissed. */
function ControlsHint() {
  const [visible, setVisible] = useState(() => {
    try {
      return !window.localStorage.getItem(HINT_KEY);
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      setVisible(false);
      try {
        window.localStorage.setItem(HINT_KEY, "1");
      } catch {
        // private mode: the hint simply shows again next time
      }
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;
  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      // private mode: the hint simply shows again next time
    }
  };
  return (
    <button
      type="button"
      onClick={dismiss}
      className="absolute top-full right-0 z-10 mt-2 flex w-56 flex-col gap-0.5 border border-border bg-popover px-2 py-1.5 text-left animate-in fade-in slide-in-from-top-1 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
    >
      <span className="absolute -top-1 right-16 size-2 rotate-45 border-t border-l border-border bg-popover" />
      <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-primary">
        Controls
      </span>
      <span className="text-xs text-muted-foreground">
        Outbreak, response and scenario settings live here.
      </span>
      <span className="font-data text-xs text-muted-foreground">
        SPACE play · → step · 1-4 speed
      </span>
    </button>
  );
}

function MoreMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const launchingRef = useRef(false);
  const launch = (open: (value: boolean) => void) => {
    launchingRef.current = true;
    setMenuOpen(false);
    setTimeout(() => open(true), 0);
  };
  return (
    <DropdownMenu
      open={menuOpen}
      onOpenChange={(open) => {
        setMenuOpen(open);
        if (open) launchingRef.current = false;
      }}
    >
      <DropdownMenuTrigger
        render={<Button size="icon" variant="ghost" aria-label="More options" />}
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex flex-col gap-1 p-1"
        // When an item opens a dialog, let the dialog own focus instead of
        // restoring it to the (now hidden) menu item.
        finalFocus={() => (launchingRef.current ? null : true)}
      >
        <DropdownMenuItem onClick={() => launch(setAboutOpen)}>About the model</DropdownMenuItem>
        <DropdownMenuItem onClick={() => launch(setDebugOpen)}>Debug log</DropdownMenuItem>
      </DropdownMenuContent>
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
      <DebugDialog open={debugOpen} onOpenChange={setDebugOpen} />
    </DropdownMenu>
  );
}

export function Header() {
  const playing = useSandbox((s) => s.playing);
  const speed = useSandbox((s) => s.speed);
  const day = useSandbox((s) => s.day);
  const config = useSandbox((s) => s.config);
  const play = useSandbox((s) => s.play);
  const pause = useSandbox((s) => s.pause);
  const setSpeed = useSandbox((s) => s.setSpeed);
  const stepOnce = useSandbox((s) => s.stepOnce);
  const openArchive = useSandbox((s) => s.openArchive);

  return (
    <CommandBar
      left={
        <>
          <ShdMark />
          <div className="flex flex-col">
            <h1 className="font-display text-xl leading-none font-semibold uppercase tracking-tight">
              {appConfig.name}
            </h1>
            <span className="flex items-center gap-1 font-data text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <span className="text-primary" aria-hidden="true">
                ▸
              </span>
              <span>{"SHD // ISAC"}</span>
              <span className="hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline">{appConfig.tagline}</span>
            </span>
          </div>
        </>
      }
      center={
        <div className="hidden items-center gap-3 md:flex">
          <div className="flex flex-col items-end leading-none">
            <span className="hud-glow font-data text-xl tabular-nums text-primary">
              T+{String(day).padStart(3, "0")}
            </span>
            <span className="font-data text-xs text-muted-foreground">
              {dateFor(config.startDate, day)}
            </span>
          </div>
          {playing ? (
            <StatusTag status="nominal">LIVE</StatusTag>
          ) : (
            <StatusTag status="standby">HELD</StatusTag>
          )}
        </div>
      }
      right={
        <>
          {playing ? (
            <BracketButton variant="solid" size="sm" onClick={pause}>
              <Pause aria-hidden="true" /> Pause
            </BracketButton>
          ) : (
            <BracketButton variant="solid" size="sm" onClick={play}>
              <Play aria-hidden="true" /> Play
            </BracketButton>
          )}
          <BracketButton variant="ghost" size="sm" onClick={stepOnce} aria-label="Step one day">
            <SkipForward aria-hidden="true" />
          </BracketButton>
          <div className="hidden items-center md:flex">
            {SPEEDS.map((option) => (
              <BracketButton
                key={option}
                variant="ghost"
                size="sm"
                aria-pressed={speed === option}
                aria-label={`Playback speed ${option}×`}
                className={speed === option ? "text-primary" : "text-muted-foreground"}
                onClick={() => setSpeed(option)}
              >
                {option}×
              </BracketButton>
            ))}
          </div>
          <BracketButton
            variant="ghost"
            size="sm"
            aria-label="Archive"
            onClick={() => openArchive()}
          >
            <Archive aria-hidden="true" />
            <span className="hidden md:inline">Archive</span>
          </BracketButton>
          <span className="hidden font-data text-xs text-muted-foreground lg:inline">
            SEED {config.seed}
          </span>
          <span className="relative">
            <ControlsDialog />
            <ControlsHint />
          </span>
          <MoreMenu />
        </>
      }
    />
  );
}
