import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabStripTab {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface TabStripProps {
  tabs: Array<TabStripTab>;
  value: string;
  onValueChange: (id: string) => void;
  trailing?: ReactNode;
  /** Panel content for the active tab, rendered inside the Base UI panel. */
  children?: ReactNode;
  className?: string;
}

/**
 * The kit tab strip on the Base UI Tabs anatomy (Root, List, Tab,
 * Indicator, Panel). The active tab is the one solid orange block with
 * dark content, styled off Base UI's own data-active attribute - never a
 * JS-applied class. The Indicator is the single source of the active fill;
 * the Tab paints no background of its own and animates colour only.
 * Arrow keys move and activate (activateOnFocus). Children render inside the
 * active panel, so tab content is associated with its tab for assistive
 * technology instead of living as a sibling.
 */
export function TabStrip({
  tabs,
  value,
  onValueChange,
  trailing,
  children,
  className,
}: TabStripProps) {
  return (
    <Tabs.Root
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
      className={cn("flex flex-col", className)}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Tabs.List
          activateOnFocus
          className="scrollbar-none relative inline-flex max-w-full min-w-0 items-stretch gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => (
            <Tabs.Tab
              key={tab.id}
              value={tab.id}
              className="hud-title relative z-10 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 px-3 text-sm whitespace-nowrap text-muted-foreground transition-[color] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 data-active:text-primary-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
            >
              {tab.icon && (
                <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                  {tab.icon}
                </span>
              )}
              {tab.label}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator
            aria-hidden="true"
            className="pointer-events-none absolute top-[var(--active-tab-top)] left-[var(--active-tab-left)] h-[var(--active-tab-height)] w-[var(--active-tab-width)] bg-primary transition-[top,left,width,height] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          />
        </Tabs.List>
        {trailing && <div className="ml-auto flex shrink-0 items-center gap-2">{trailing}</div>}
      </div>
      {tabs.map((tab) => (
        <Tabs.Panel
          key={tab.id}
          value={tab.id}
          tabIndex={-1}
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          {tab.id === value ? children : null}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
