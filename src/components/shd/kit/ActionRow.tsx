import { cn } from "@/lib/utils";
import { BracketButton } from "./BracketButton";

export interface ActionRowAction {
  id: string;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface ActionRowProps {
  actions: Array<ActionRowAction>;
  className?: string;
}

/**
 * The dossier's orange text action row: a wrapping row of ghost kit
 * buttons in the primary colour. A disabled action is the same button
 * dimmed by opacity only - it stays labelled so the unavailable path is
 * still readable, and it never fires onSelect.
 */
export function ActionRow({ actions, className }: ActionRowProps) {
  if (actions.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {actions.map((action) => (
        <BracketButton
          key={action.id}
          variant="ghost"
          size="sm"
          data-action-id={action.id}
          disabled={action.disabled}
          onClick={() => action.onSelect()}
          className="px-0 text-primary hover:text-primary"
        >
          {action.label}
        </BracketButton>
      ))}
    </div>
  );
}
