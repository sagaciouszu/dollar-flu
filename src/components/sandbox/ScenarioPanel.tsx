import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TerminalDialog } from "@/components/shd/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { copyText } from "@/lib/clipboard";
import {
  decodeShareCode,
  deleteScenario,
  encodeShareCode,
  listScenarios,
  loadScenario,
  type Scenario,
  saveScenario,
  scenarioFromConfig,
  scenarioPermalink,
} from "@/lib/scenario";
import { STORIES } from "@/sim/stories";
import type { StoryId } from "@/sim/types";
import { useSandbox } from "@/store/sandbox";

const STORY_OPTIONS = Object.values(STORIES).map(({ id, label }) => ({ value: id, label }));

function copy(text: string, label: string): void {
  void copyText(text).then((ok) =>
    ok ? toast.success(`${label} copied`) : toast.error("Clipboard unavailable"),
  );
}

export function ScenarioPanel() {
  const config = useSandbox((s) => s.config);
  const initialConfig = useSandbox((s) => s.initialConfig);
  const load = useSandbox((s) => s.loadScenario);
  const updateConfig = useSandbox((s) => s.updateConfig);
  const [importCode, setImportCode] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Scenario[]>(() => listScenarios());
  const [name, setName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  // Share the start, never the present: the live config carries directives,
  // trust costs and toggles the receiving run must not inherit.
  const current: Scenario = scenarioFromConfig("current run", initialConfig);
  const shareCode = encodeShareCode(current);

  useEffect(() => {
    setSaved(listScenarios());
  }, []);

  const importFromCode = (code: string) => {
    try {
      const scenario = decodeShareCode(code);
      load(scenario);
      toast.success(`Loaded "${scenario.name}"`);
      setImportCode("");
      setImportError(null);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Invalid share code");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">
          Share start state
        </span>
        <div className="flex gap-1">
          <Input
            readOnly
            value={shareCode}
            className="font-data text-xs"
            aria-label="Share code"
            spellCheck={false}
            autoComplete="off"
          />
          <Button size="sm" variant="outline" onClick={() => copy(shareCode, "Share code")}>
            Copy
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => copy(scenarioPermalink(current), "Permalink")}
          >
            Link
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">
          Load start state
        </span>
        <div className="flex gap-1">
          <Input
            value={importCode}
            onChange={(event) => {
              setImportCode(event.target.value);
              setImportError(null);
            }}
            placeholder="DF1.…"
            className="font-data text-xs"
            aria-label="Start state code to load"
            aria-invalid={importError !== null}
            aria-describedby={importError ? "seed-error" : undefined}
          />
          <Button size="sm" onClick={() => importFromCode(importCode)} disabled={!importCode}>
            Load
          </Button>
        </div>
        {importError && (
          <p id="seed-error" role="alert" className="text-xs text-destructive">
            {importError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Story track</span>
        <Select
          items={STORY_OPTIONS}
          value={config.story ?? "canon"}
          onValueChange={(value) => updateConfig({ story: value as StoryId })}
        >
          <SelectTrigger size="sm" aria-label="Story track">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STORY_OPTIONS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Switching the track restarts the run from day 0.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <span className="flex items-center justify-between text-xs uppercase tracking-widest text-muted-foreground">
          Saved scenarios
          <Button size="xs" variant="outline" onClick={() => setDialogOpen(true)}>
            Save start state
          </Button>
          <TerminalDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            title="Save start state"
            subtitle="Stores the start state only: parameters, seed, interventions. Results are recomputed on load."
          >
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Scenario name"
              aria-label="Scenario name"
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                disabled={!name.trim()}
                onClick={() => {
                  saveScenario(scenarioFromConfig(name.trim(), initialConfig));
                  setSaved(listScenarios());
                  setName("");
                  setDialogOpen(false);
                  toast.success("Scenario saved");
                }}
              >
                Save
              </Button>
            </div>
          </TerminalDialog>
        </span>
        {saved.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nothing saved yet. Save the current start state to reuse it later.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {saved.map((scenario) => (
              <li key={scenario.name} className="flex items-center gap-2">
                <span className="flex-1 truncate text-sm">{scenario.name}</span>
                <span className="font-data text-xs text-muted-foreground">
                  D0 seed {scenario.config.seed}
                </span>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    const loaded = loadScenario(scenario.name);
                    if (loaded) {
                      load(loaded);
                      toast.success(`Loaded "${loaded.name}"`);
                    }
                  }}
                >
                  Load
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    deleteScenario(scenario.name);
                    setSaved(listScenarios());
                    toast("Scenario deleted", {
                      action: {
                        label: "Undo",
                        onClick: () => {
                          saveScenario(scenario);
                          setSaved(listScenarios());
                        },
                      },
                    });
                  }}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        A seed code reproduces the identical run anywhere: same parameters, same random stream.
      </p>
    </div>
  );
}
