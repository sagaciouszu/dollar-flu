import { useState } from "react";
import { ComparePanel } from "@/components/sandbox/ComparePanel";
import { OutbreakPanel } from "@/components/sandbox/OutbreakPanel";
import { ResponsePanel } from "@/components/sandbox/ResponsePanel";
import { ScenarioPanel } from "@/components/sandbox/ScenarioPanel";
import { Biohazard, FlaskConical, Siren } from "@/components/shd/icons";
import { TabStrip } from "@/components/shd/kit";

const TABS = [
  { id: "outbreak", label: "Outbreak", icon: <Biohazard aria-hidden="true" /> },
  { id: "response", label: "Response", icon: <Siren aria-hidden="true" /> },
  { id: "scenario", label: "Scenario", icon: <FlaskConical aria-hidden="true" /> },
] as const;

export function ControlTabs() {
  const [value, setValue] = useState<string>("outbreak");
  return (
    <div className="flex flex-col gap-3">
      <TabStrip tabs={[...TABS]} value={value} onValueChange={setValue} />
      {/* Panels stay mounted and hide when inactive, as the old tabs did. */}
      <div hidden={value !== "outbreak"}>
        <OutbreakPanel />
      </div>
      <div hidden={value !== "response"}>
        <ResponsePanel />
      </div>
      <div hidden={value !== "scenario"}>
        <div className="flex flex-col gap-4">
          <ScenarioPanel />
          <div className="h-px bg-border" aria-hidden="true" />
          <ComparePanel />
        </div>
      </div>
    </div>
  );
}
