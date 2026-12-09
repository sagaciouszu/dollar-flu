import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { useSandbox } from "@/store/sandbox";

function copy(text: string, label: string): void {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Clipboard unavailable"));
}

export function ScenarioPanel() {
  const config = useSandbox((s) => s.config);
  const load = useSandbox((s) => s.loadScenario);
  const [importCode, setImportCode] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Scenario[]>(() => listScenarios());
  const [name, setName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const current: Scenario = scenarioFromConfig("current run", config);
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
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Share seed</span>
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
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Load seed</span>
        <div className="flex gap-1">
          <Input
            value={importCode}
            onChange={(event) => {
              setImportCode(event.target.value);
              setImportError(null);
            }}
            placeholder="DF1.…"
            className="font-data text-xs"
            aria-label="Seed code to load"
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
        <span className="flex items-center justify-between text-xs uppercase tracking-widest text-muted-foreground">
          Saved scenarios
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger render={<Button size="xs" variant="outline" />}>
              Save current
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save scenario</DialogTitle>
                <DialogDescription>
                  Stores the inputs only - parameters, seed, interventions. Results are recomputed
                  on load.
                </DialogDescription>
              </DialogHeader>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Scenario name"
                aria-label="Scenario name"
              />
              <DialogFooter>
                <Button
                  size="sm"
                  disabled={!name.trim()}
                  onClick={() => {
                    saveScenario(scenarioFromConfig(name.trim(), config));
                    setSaved(listScenarios());
                    setName("");
                    setDialogOpen(false);
                    toast.success("Scenario saved");
                  }}
                >
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </span>
        {saved.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nothing saved yet. Save the current run to reuse it later.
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
