import type { ReactNode } from "react";
import { InfoIcon } from "@/components/shd/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface InfoTipProps {
  hint: string;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

/** Label with a hoverable info box - for abbreviations and jargon. */
export function InfoTip({ hint, children, side = "top" }: InfoTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="inline-flex cursor-help items-center gap-1 border-b border-dotted border-muted-foreground/50 bg-transparent p-0 text-inherit"
          />
        }
      >
        {children}
        <InfoIcon className="size-3 text-muted-foreground" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-64 text-pretty leading-snug">
        {hint}
      </TooltipContent>
    </Tooltip>
  );
}
