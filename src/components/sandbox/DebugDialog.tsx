import { Copy, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/reui/badge";
import { TerminalDialog } from "@/components/shd/TerminalDialog";
import { Button } from "@/components/ui/button";
import { type DebugLevel, debugLog } from "@/lib/debug-log";
import { balanceRows } from "@/sim/model/balance";

const VARIANT: Record<
  DebugLevel,
  "outline" | "info-light" | "success-light" | "warning-light" | "destructive-light"
> = {
  debug: "outline",
  info: "info-light",
  warn: "warning-light",
  error: "destructive-light",
};

interface DebugDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DebugDialog({ open, onOpenChange }: DebugDialogProps) {
  const [, setTick] = useState(0);
  const entries = [...debugLog.list()].reverse();

  useEffect(() => {
    if (!open) return;
    return debugLog.subscribe(() => setTick((tick) => tick + 1));
  }, [open]);

  return (
    <TerminalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Debug log"
      subtitle="Structured record of what this session did. Copy it as JSONL for later ingestion; it is also readable from the console as window.__dollarFluDebug."
      className="sm:max-w-3xl"
    >
      <div className="flex items-center gap-2">
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            navigator.clipboard
              .writeText(debugLog.toJSONL())
              .then(() => toast.success("Debug log copied as JSONL"))
              .catch(() => toast.error("Clipboard unavailable"));
          }}
        >
          <Copy aria-hidden="true" /> Copy JSONL
        </Button>
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            navigator.clipboard
              .writeText(JSON.stringify(balanceRows(), null, 2))
              .then(() => toast.success("Balance table copied as JSON"))
              .catch(() => toast.error("Clipboard unavailable"));
          }}
        >
          <Copy aria-hidden="true" /> Copy balance
        </Button>
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            debugLog.clear();
            setTick((tick) => tick + 1);
          }}
        >
          <Trash2 aria-hidden="true" /> Clear
        </Button>
        <span className="ml-auto font-data text-xs text-muted-foreground">
          {entries.length} entries
        </span>
      </div>
      <div className="min-h-0 overflow-y-auto border-t border-border">
        {entries.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Nothing logged yet.</p>
        ) : (
          <ol>
            {entries.map((entry) => (
              <li
                key={entry.seq}
                className="flex items-start gap-2 border-b border-border/60 px-1 py-1.5 last:border-0"
              >
                <Badge variant={VARIANT[entry.level]}>{entry.level}</Badge>
                <span className="w-20 shrink-0 font-data text-xs text-muted-foreground">
                  {entry.at.slice(11, 19)}
                </span>
                <span className="w-16 shrink-0 text-xs uppercase tracking-wider text-muted-foreground">
                  {entry.topic}
                </span>
                <span className="min-w-0 flex-1 text-xs">{entry.message}</span>
                {entry.data !== undefined && (
                  <code className="max-w-56 truncate font-data text-xs text-muted-foreground">
                    {JSON.stringify(entry.data)}
                  </code>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </TerminalDialog>
  );
}
