import { Collapsible } from "@base-ui/react/collapsible";
import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/shd/icons";
import { cn } from "@/lib/utils";
import { TickRule } from "./TickRule";

export interface MapInstrumentProps {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * The over-map legend readout: a Base UI collapsible collapsed to one
 * summary line by default - title, tick rule, summary and a chevron on a
 * hairline frame, with no filled card. Open state rides on data-open from
 * the Base UI parts (Root/Panel; the Trigger only gets data-panel-open),
 * so the Tailwind `group` sits on the Root for group-data-open to match.
 * The marker rows are the caller's children.
 */
export function MapInstrument({
  title,
  summary,
  defaultOpen,
  children,
  className,
}: MapInstrumentProps) {
  return (
    <Collapsible.Root
      defaultOpen={defaultOpen}
      className={cn("group flex min-w-0 flex-col border border-border", className)}
    >
      <Collapsible.Trigger className="flex cursor-pointer items-center gap-2 px-3 py-2 text-left outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset">
        <span className="hud-title shrink-0 text-sm font-semibold">{title}</span>
        <TickRule className="min-w-2 flex-1" />
        {summary && <span className="hud-meta hud-value shrink-0">{summary}</span>}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-open:rotate-180 motion-reduce:transition-none"
        />
      </Collapsible.Trigger>
      <Collapsible.Panel className="grid grid-rows-[0fr] overflow-hidden border-t border-border transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-closed:opacity-0 data-open:grid-rows-[1fr] motion-reduce:transition-none">
        <div className="flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden px-3 py-2">
          {children}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
