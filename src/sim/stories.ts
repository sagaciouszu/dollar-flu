import { DEFAULT_EVENTS, type EventDef } from "@/sim/events";
import type { RunConfig, ScriptedBeat, StoryId } from "@/sim/types";

/** A coded story track: the deterministic arc layered on the ambient events. */
export interface Story {
  id: StoryId;
  label: string;
  beats: EventDef[];
  suppress?: string[];
}

export const STORIES: Record<StoryId, Story> = {
  canon: { id: "canon", label: "Canon", beats: [] },
  containment: { id: "containment", label: "Containment", beats: [] },
};

/** Authored beats become one-shot scripted defs that fire on their day. */
export function scriptToDefs(beats: ScriptedBeat[]): EventDef[] {
  return beats.map(({ day, ...beat }) => ({
    ...beat,
    when: undefined,
    atDay: day,
    nature: "scripted",
  }));
}

/** The ambient events minus anything the track suppresses, plus its beats. */
export function mergeEventDefs(
  base: EventDef[],
  story: Story,
  script?: ScriptedBeat[],
): EventDef[] {
  const suppressed = new Set(story.suppress ?? []);
  const beats = script ? scriptToDefs(script) : story.beats;
  return [...base.filter((def) => !suppressed.has(def.id)), ...beats];
}

/** Every event def a run uses: the selected track merged over the ambient layer. */
export function eventDefsFor(config: RunConfig): EventDef[] {
  return mergeEventDefs(DEFAULT_EVENTS, STORIES[config.story ?? "canon"], config.script);
}
