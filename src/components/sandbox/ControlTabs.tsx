import { Biohazard, FlaskConical, Siren } from "lucide-react";
import { ComparePanel } from "@/components/sandbox/ComparePanel";
import { OutbreakPanel } from "@/components/sandbox/OutbreakPanel";
import { ResponsePanel } from "@/components/sandbox/ResponsePanel";
import { ScenarioPanel } from "@/components/sandbox/ScenarioPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function ControlTabs() {
  return (
    <Tabs defaultValue="outbreak">
      <TabsList>
        <TabsTrigger value="outbreak">
          <Biohazard aria-hidden="true" /> Outbreak
        </TabsTrigger>
        <TabsTrigger value="response">
          <Siren aria-hidden="true" /> Response
        </TabsTrigger>
        <TabsTrigger value="scenario">
          <FlaskConical aria-hidden="true" /> Scenario
        </TabsTrigger>
      </TabsList>
      <TabsContent value="outbreak">
        <OutbreakPanel />
      </TabsContent>
      <TabsContent value="response">
        <ResponsePanel />
      </TabsContent>
      <TabsContent value="scenario">
        <div className="flex flex-col gap-4">
          <ScenarioPanel />
          <div className="h-px bg-border" />
          <ComparePanel />
        </div>
      </TabsContent>
    </Tabs>
  );
}
