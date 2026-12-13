import { type MouseEvent, type RefObject, useCallback, useState } from "react";
import type { PatchId } from "@/sim/types";

export interface MapHover {
  id: PatchId;
  x: number;
  y: number;
}

/** The map's pointer hover: the region under the pointer and where to place its readout. */
export function useMapHover(containerRef: RefObject<HTMLDivElement | null>) {
  const [hover, setHover] = useState<MapHover | null>(null);
  const clearHover = useCallback(() => setHover(null), []);
  const handleHover = (id: PatchId | null, event?: MouseEvent) => {
    if (!id) {
      setHover(null);
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    setHover({
      id,
      x: event ? event.clientX - (rect?.left ?? 0) : 24,
      y: event ? event.clientY - (rect?.top ?? 0) : 24,
    });
  };
  return { hover, handleHover, clearHover };
}
