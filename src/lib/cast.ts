import { type Cast, castMember, fillCastNames, killCastMember } from "@/sim/model/cast";
import type { EventRecord } from "@/sim/types";

export function withCastDeaths(cast: Cast, events: readonly EventRecord[]): Cast {
  return events.reduce((current, event) => {
    const death = event.castDeath;
    if (!death) return current;
    return killCastMember(current, death.voice, { day: event.day, cause: death.cause });
  }, cast);
}

export function resolveCastEvent(cast: Cast, event: EventRecord): EventRecord {
  const author = event.castVoice ? castMember(cast, event.castVoice).name.display : undefined;
  const body = fillCastNames(event.body, cast);
  const attribution =
    author === undefined
      ? event.attribution
      : event.attribution
        ? author + ", " + event.attribution
        : author;
  if (body === event.body && attribution === event.attribution) return event;
  return { ...event, body, attribution };
}

export function resolveCastEvents(cast: Cast, events: readonly EventRecord[]): EventRecord[] {
  return events.map((event) => resolveCastEvent(cast, event));
}
