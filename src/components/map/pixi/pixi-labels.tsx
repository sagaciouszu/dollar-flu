import { type JSX, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface PixiLabelsProps {
  labels: Array<{
    id: string;
    text: string;
    point: [number, number];
    anchor?: "start" | "middle" | "end";
  }>;
  /** viewBox width/height the points were projected into. */
  width: number;
  height: number;
  className?: string;
}

type Anchor = NonNullable<PixiLabelsProps["labels"][number]["anchor"]>;

/** Anchor to the CSS translate that keeps the text on its point. */
const ANCHOR_SHIFT: Record<Anchor, string> = {
  start: "translateX(0%)",
  middle: "translateX(-50%)",
  end: "translateX(-100%)",
};

/**
 * DOM text over the Pixi map canvas. The stage scales the viewBox uniformly to
 * fit its host and centres it, so every label is placed with the same fit
 * transform; keeping text in the DOM keeps it crisp and accessible. The canvas
 * already mirrors every region to screen readers, so the overlay is hidden.
 */
export function PixiLabels({ labels, width, height, className }: PixiLabelsProps): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const parent = hostRef.current?.parentElement;
    if (!parent) return;
    const measure = (entries?: ResizeObserverEntry[]) => {
      const rect = entries?.[0]?.contentRect;
      setSize({
        width: rect?.width ?? parent.clientWidth,
        height: rect?.height ?? parent.clientHeight,
      });
    };
    // jsdom has no ResizeObserver: fall back to the parent's client size (0).
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  const scale = width > 0 && height > 0 ? Math.min(size.width / width, size.height / height) : 0;
  const originX = (size.width - width * scale) / 2;
  const originY = (size.height - height * scale) / 2;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {labels.map((label) => (
        <span
          key={label.id}
          className="absolute font-data text-xs whitespace-nowrap text-muted-foreground uppercase [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]"
          style={{
            left: originX + label.point[0] * scale,
            top: originY + label.point[1] * scale,
            transform: ANCHOR_SHIFT[label.anchor ?? "middle"],
          }}
        >
          {label.text}
        </span>
      ))}
    </div>
  );
}
