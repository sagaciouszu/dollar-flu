import { type Container, Graphics } from "pixi.js";
import type { EventSeverity } from "@/sim/types";

export interface EventArcPoints {
  from: [number, number];
  to: [number, number];
  severity: EventSeverity;
}

const ARC_COLOR = 0xff7a00;
const RING_COLOR = 0xff7a00;

/** Points along the bowed arc from source to patch, on the travel-arc geometry. */
export function arcCurve(
  from: [number, number],
  to: [number, number],
  segments = 24,
): [number, number][] {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.max(1, Math.hypot(dx, dy));
  const bend = length * 0.18;
  const cx = (x1 + x2) / 2 - (dy / length) * bend;
  const cy = (y1 + y2) / 2 + (dx / length) * bend;
  return Array.from({ length: segments + 1 }, (_, index) => {
    const t = index / segments;
    const u = 1 - t;
    return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2] as [
      number,
      number,
    ];
  });
}

export interface DrawPixiEventInput {
  container: Container;
  arc: EventArcPoints | null;
  /** viewBox-to-screen scale, so the ring and the dash stay screen-sized. */
  scale: number;
}

/**
 * The open event's map mark: a dashed causal arc from the outbreak's origin
 * to the patch, and the scan ring the ticker expands and fades. Returns the
 * ring so the caller can animate it; null when no event is open.
 */
export function drawPixiEvent({ container, arc, scale }: DrawPixiEventInput): Graphics | null {
  for (const child of container.removeChildren()) child.destroy();
  if (!arc) return null;
  const unit = scale > 0 ? 1 / scale : 1;
  const points = arcCurve(arc.from, arc.to);
  const path = new Graphics();
  let draw = true;
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index];
    if (draw) {
      path.moveTo(points[index - 1][0], points[index - 1][1]);
      path.lineTo(x, y);
    }
    draw = !draw;
  }
  path.setStrokeStyle({ width: 1.2 * unit, color: ARC_COLOR, alpha: 0.55 });
  path.stroke();
  container.addChild(path);

  const ring = new Graphics();
  ring.label = "event-scan";
  ring.position.set(arc.to[0], arc.to[1]);
  ring.circle(0, 0, 12 * unit);
  ring.setStrokeStyle({ width: 1.4 * unit, color: RING_COLOR, alpha: 0.8 });
  ring.stroke();
  ring.circle(0, 0, 4 * unit);
  ring.setFillStyle({ color: RING_COLOR, alpha: 0.9 });
  ring.fill();
  container.addChild(ring);
  return ring;
}

export interface EventFrame {
  alpha: number;
  phase: number;
  ringScale: number;
  ringAlpha: number;
  /** The fade is over: the layer can drop its children. */
  clear: boolean;
}

/**
 * One frame of the event mark's life: the scan ring expands and fades while
 * the event is open, and the whole mark fades out once it resolves. Reduced
 * motion snaps both: a still ring, then an instant clear.
 */
export function eventFrame(
  alpha: number,
  phase: number,
  active: boolean,
  reduced: boolean,
): EventFrame {
  if (reduced) {
    return {
      alpha: active ? 1 : 0,
      phase: 0,
      ringScale: 1,
      ringAlpha: active ? 0.8 : 0,
      clear: !active,
    };
  }
  const nextAlpha = alpha + ((active ? 1 : 0) - alpha) * 0.08;
  const nextPhase = active ? (phase + 0.012) % 1 : 0;
  return {
    alpha: nextAlpha,
    phase: nextPhase,
    ringScale: 1 + nextPhase * 1.6,
    ringAlpha: active ? 0.8 * (1 - nextPhase) : 0,
    clear: !active && nextAlpha < 0.02,
  };
}
