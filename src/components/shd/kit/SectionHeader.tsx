import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { TickRule } from "@/components/shd/TickRule";

interface SectionHeaderProps {
  icon?: ReactNode;
  title: string;
  meta?: string;
  actions?: ReactNode;
}

/** Decorative icons are hidden from assistive tech: the title carries the meaning. */
function decorativeIcon(icon: ReactNode): ReactNode {
  if (!isValidElement(icon) || icon.type === Fragment) return icon;
  return cloneElement(icon as ReactElement<{ "aria-hidden"?: boolean }>, {
    "aria-hidden": true,
  });
}

/**
 * The kit's one heading primitive: decorative icon, uppercase title, a
 * tick rule, then meta and actions on the trailing edge.
 */
export function SectionHeader({ icon, title, meta, actions }: SectionHeaderProps) {
  return (
    <div className="shd-header flex items-center gap-2 px-3 pt-2 pb-1">
      {icon && (
        <span aria-hidden="true" className="inline-flex shrink-0 text-primary [&>svg]:size-3.5">
          {decorativeIcon(icon)}
        </span>
      )}
      <h2 className="hud-title min-w-0 truncate text-sm font-semibold">{title}</h2>
      <TickRule className="min-w-2 flex-1" />
      {meta && <span className="hud-meta hud-value min-w-0 truncate">{meta}</span>}
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </div>
  );
}
