import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Trash2 } from "@/components/shd/icons";
import { StatusTag, TerminalDialog } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { type DebugLevel, debugLog } from "@/lib/debug-log";
import type { StatusKind } from "@/lib/status";
import { balanceRows } from "@/sim/model/balance";

const VARIANT: Record<DebugLevel, StatusKind> = {
  debug: "standby",
  info: "nominal",
  warn: "alert",
  error: "critical",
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
            void copyText(debugLog.toJSONL()).then((ok) =>
              ok
                ? toast.success("Debug log copied as JSONL")
                : toast.error("Clipboard unavailable"),
            );
          }}
        >
          <Copy aria-hidden="true" /> Copy JSONL
        </Button>
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            void copyText(JSON.stringify(balanceRows(), null, 2)).then((ok) =>
              ok
                ? toast.success("Balance table copied as JSON")
                : toast.error("Clipboard unavailable"),
            );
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
                <StatusTag status={VARIANT[entry.level]}>{entry.level}</StatusTag>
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
