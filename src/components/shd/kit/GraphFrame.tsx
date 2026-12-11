import type { ReactNode } from "react";
import { Frame } from "./Frame";

export interface GraphFrameProps {
  title: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * The chart grammar frame: the kit hard frame (hairline border, corner
 * brackets) with a title row - title, tick rule, meta, actions - around a
 * plot slot. Owns no chart library; the caller draws the plot inside.
 */
export function GraphFrame({ title, meta, actions, children, className }: GraphFrameProps) {
  return (
    <Frame title={title} meta={meta} actions={actions} className={className}>
      <div data-slot="plot" className="relative min-w-0">
        {children}
      </div>
    </Frame>
  );
}
