import type { ReactNode } from "react";
import { InfoIcon } from "@/components/shd/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface InfoTipProps {
  hint: string;
  /** A term inside the hint that opens a second layer: the manual nests. */
  detail?: { term: string; hint: string };
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

/** The hint with its first mention of the detail term, and the detail as plain text after it. */
function HintWithDetail({
  hint,
  detail,
}: {
  hint: string;
  detail: { term: string; hint: string };
}) {
  const at = hint.indexOf(detail.term);
  if (at < 0) return <>{hint}</>;
  return (
    <>
      {hint.slice(0, at)}
      <span className="text-foreground">{detail.term}</span>
      {hint.slice(at + detail.term.length)}{" "}
      <span className="text-muted-foreground">{detail.hint}</span>
    </>
  );
}

/** Label with a hoverable info box - for abbreviations and jargon. */
export function InfoTip({ hint, detail, children, side = "top" }: InfoTipProps) {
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
        {detail ? <HintWithDetail hint={hint} detail={detail} /> : hint}
      </TooltipContent>
    </Tooltip>
  );
}
