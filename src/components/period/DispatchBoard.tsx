import { useRef, useState } from "react";
import type { DispatchTokenPlacement, DispatchTokenKind } from "@/sim/civilian-impact";
import { useSandbox } from "@/store/sandbox";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** 25px grid snap for the NYC map viewBox 1000×754.9. */
const GRID = 25;

/** Maximum tokens visible at once - prevents the board from overflowing. */
const MAX_TOKENS = 16;

interface DragState {
  active: boolean;
  kind: DispatchTokenKind | null;
  lastX: number;
  lastY: number;
  x: number;
  y: number;
  tokenId?: string;
  boro?: string;
}

const IDLE: DragState = { active: false, kind: null, lastX: 0, lastY: 0, x: 0, y: 0 };

export function DispatchBoard({
  tokenKind,
  setTokenKind,
}: {
  tokenKind: DispatchTokenKind | null;
  setTokenKind: (kind: DispatchTokenKind | null) => void;
}) {
  const tokens = useSandbox((s) => s.config.dispatchTokens ?? []);
  const placeToken = useSandbox((s) => s.placeDispatchToken);
  const removeToken = useSandbox((s) => s.removeDispatchToken);
  const reducedMotion = useReducedMotion();
  const [drag, setDrag] = useState<DragState>(IDLE);
  const dragRef = useRef<DragState>(IDLE);
  dragRef.current = drag;

  const snap = (val: number): number => Math.round(val / GRID) * GRID;

  const placeAt = (kind: DispatchTokenKind, boro: string, x: number, y: number) => {
    placeToken(kind, boro, snap(x), snap(y));
    setTokenKind(null);
  };

  const tokenPlacements = (tokens ?? []).map((t) => ({
    id: t.id,
    kind: t.kind,
    boro: t.boro,
    x: snap(t.x ?? 0),
    y: snap(t.y ?? 0),
    placedDay: t.placedDay,
  }));

  const renderToken = (t: DispatchTokenPlacement): React.ReactNode => {
    const isDragging = drag.active && drag.tokenId === t.id;

    return (
      <g
        key={t.id}
        className="q-dispatch-token"
        role="button"
        tabIndex={0}
        aria-label={t.kind + " on " + t.boro + ", press Enter to move, Delete to remove"}
        aria-pressed={isDragging ? true : false}
        onPointerDown={(e: React.PointerEvent<SVGGElement>) => {
          if (reducedMotion) return;
          e.preventDefault();
          setDrag({
            active: true,
            kind: t.kind,
            lastX: e.clientX,
            lastY: e.clientY,
            x: snap(t.x ?? 0),
            y: snap(t.y ?? 0),
            tokenId: t.id,
            boro: t.boro,
          });
        }}
        onPointerMove={(e: React.PointerEvent<SVGGElement>) => {
          if (!drag.active || reducedMotion) return;
          setDrag((prev) => ({
            ...prev,
            lastX: e.clientX,
            lastY: e.clientY,
            x: snap(prev.x + (e.clientX - drag.lastX)),
            y: snap(prev.y + (e.clientY - drag.lastY)),
          }));
        }}
        onPointerUp={() => {
          const current = dragRef.current;
          if (!current.active || !current.kind) {
            setDrag(IDLE);
            return;
          }
          if (!reducedMotion) {
            removeToken(current.tokenId ?? "");
            placeAt(current.kind, current.boro ?? "MN", current.x, current.y);
          }
          setDrag(IDLE);
        }}
        onKeyDown={(e: React.KeyboardEvent<SVGGElement>) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (drag.active && drag.tokenId === t.id) {
              removeToken(t.id);
              placeAt(drag.kind ?? t.kind, drag.boro ?? t.boro, drag.x, drag.y);
              setDrag(IDLE);
            } else {
              setDrag({
                active: true,
                kind: t.kind,
                lastX: 0,
                lastY: 0,
                x: snap(t.x ?? 0),
                y: snap(t.y ?? 0),
                tokenId: t.id,
                boro: t.boro,
              });
            }
          } else if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            removeToken(t.id);
            setDrag(IDLE);
          } else if (drag.active && drag.tokenId === t.id) {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setDrag((prev) => ({ ...prev, x: snap(prev.x + GRID) }));
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              setDrag((prev) => ({ ...prev, x: snap(prev.x - GRID) }));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setDrag((prev) => ({ ...prev, y: snap(prev.y - GRID) }));
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setDrag((prev) => ({ ...prev, y: snap(prev.y + GRID) }));
            }
          }
        }}
        data-x={snap(t.x ?? 0)}
        data-y={snap(t.y ?? 0)}
      />
    );
  };

  return (
    <div className="q-dispatch-board" aria-live="polite">
      {tokenPlacements.map((t) => renderToken(t))}
      {tokenKind !== null && (tokenPlacements.length < MAX_TOKENS ? (
        <button
          type="button"
          className="q-dispatch-placeholder"
          aria-label={"Place " + tokenKind + " token at the board centre"}
          onClick={() => placeAt(tokenKind, "MN", 500, 377)}
        />
      ) : (
        <p className="q-dispatch-full">DISPATCH BOARD FULL</p>
      ))}
    </div>
  );
}
