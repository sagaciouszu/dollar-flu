import { PATCH_META, POPULATION_ROWS } from "@/data/populations";
import { compareRuns } from "@/lib/compare";
import { PRESETS, type PresetId } from "@/sim/presets";
import { buildPatchTree } from "@/sim/tree";

export interface CompareRequest {
  requestId: number;
  aId: PresetId;
  bId: PresetId;
}

// Two full-world 365-day runs block the main thread for tens of seconds, so the
// comparison lives here. The tree is rebuilt locally - the store is main-thread only.
const tree = buildPatchTree(POPULATION_ROWS, PATCH_META);

self.addEventListener("message", (event: MessageEvent<CompareRequest>) => {
  const { requestId, aId, bId } = event.data;
  const result = compareRuns(tree, PRESETS[aId], PRESETS[bId]);
  self.postMessage({ requestId, result });
});
