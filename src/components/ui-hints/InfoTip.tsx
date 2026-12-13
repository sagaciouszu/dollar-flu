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

/** The hint with its first mention of the detail term turned into its own tip. */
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
      <InfoTip hint={detail.hint} side="bottom">
        {detail.term}
      </InfoTip>
      {hint.slice(at + detail.term.length)}
      {/* Focus cannot reach a tooltip inside a tooltip, so the same text is
          exposed to assistive tech here, not only behind the nested trigger. */}
      <span className="sr-only"> {detail.hint}</span>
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
