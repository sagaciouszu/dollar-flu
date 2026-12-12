import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { BracketButton, type BracketButtonProps } from "./BracketButton";

/** How long an irreversible order must be held before it commits. */
export const HOLD_TO_CONFIRM_MS = 600;

export interface HoldButtonProps extends Omit<BracketButtonProps, "onClick"> {
  /** Fires only when the hold completes; a click alone never commits. */
  onConfirm: () => void;
  /** Why the order needs a hold, wired to the button's aria-describedby. */
  reason?: string;
  holdMs?: number;
}

const isHoldKey = (key: string): boolean => key === "Enter" || key === " " || key === "Spacebar";

/**
 * Hold-to-confirm for irreversible orders: the action commits only after a
 * pointer press or an Enter/Space press is held for ~600ms. Progress is shown
 * as a text percentage and a hairline fill, updated by a timer rather than an
 * animation, so it works unchanged under reduced motion. The reason is exposed
 * through aria-describedby; a plain click or a short press cancels.
 */
export function HoldButton({
  onConfirm,
  reason = "This standing order is permanent for the run and cannot be taken back. Hold to confirm.",
  holdMs = HOLD_TO_CONFIRM_MS,
  disabled,
  className,
  children,
  ...rest
}: HoldButtonProps) {
  const [progress, setProgress] = useState(0);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const descriptionId = useId();

  const stop = () => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setProgress(0);
  };

  // A hold never outlives the button: clearing the interval on unmount keeps
  // a navigated-away dossier from committing an order it no longer shows.
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    },
    [],
  );

  const start = () => {
    if (disabled || timer.current !== null) return;
    startedAt.current = Date.now();
    timer.current = window.setInterval(() => {
      const ratio = Math.min(1, (Date.now() - startedAt.current) / holdMs);
      if (ratio >= 1) {
        stop();
        onConfirm();
      } else {
        setProgress(ratio);
      }
    }, 40);
  };

  const percent = Math.round(progress * 100);

  return (
    <>
      <BracketButton
        {...rest}
        disabled={disabled}
        aria-describedby={descriptionId}
        data-hold-progress={percent}
        className={cn("relative overflow-hidden", className)}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          start();
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(event) => {
          if (!isHoldKey(event.key) || event.repeat) return;
          // Enter/Space would otherwise fire a click on release: the hold owns
          // the whole gesture, so the native activation is suppressed.
          event.preventDefault();
          start();
        }}
        onKeyUp={(event) => {
          if (isHoldKey(event.key)) stop();
        }}
        onBlur={stop}
        onClick={(event) => event.preventDefault()}
      >
        {children}
        <span aria-hidden="true" className="font-data text-xs tabular-nums text-muted-foreground">
          {percent > 0 ? `${percent}%` : "HOLD"}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-current"
          style={{ width: `${percent}%` }}
        />
      </BracketButton>
      <span id={descriptionId} className="sr-only">
        {reason}
      </span>
    </>
  );
}
