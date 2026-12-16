export interface TooltipSize {
  width: number;
  height: number;
}

/**
 * Places the region readout beside the pointer but inside the map frame on
 * both axes: at the right or bottom edge the tooltip keeps its values on
 * screen instead of hanging off it.
 */
export function tooltipPosition(
  pointer: { x: number; y: number },
  frame: TooltipSize,
  tip: TooltipSize,
  gap = 12,
  margin = 4,
): { left: number; top: number } {
  const maxLeft = Math.max(margin, frame.width - tip.width - margin);
  const maxTop = Math.max(margin, frame.height - tip.height - margin);
  return {
    left: Math.min(Math.max(margin, pointer.x + gap), maxLeft),
    top: Math.min(Math.max(margin, pointer.y + gap), maxTop),
  };
}
