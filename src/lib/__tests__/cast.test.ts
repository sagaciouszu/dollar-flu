import { resolveCastEvent, withCastDeaths } from "@/lib/cast";
import { castMember, createCast } from "@/sim/model/cast";
import type { EventRecord } from "@/sim/types";

const record = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "beat",
  day: 3,
  level: 2,
  title: "Beat",
  body: "Body.",
  severity: "info",
  ...over,
});

describe("run cast", () => {
  it("kills a declared voice with the event's day and cause", () => {
    const cast = createCast(1);
    const after = withCastDeaths(cast, [
      record({ castDeath: { voice: "er-nurse", cause: "Respiratory failure" } }),
    ]);
    expect(castMember(after, "er-nurse").death).toEqual({
      day: 3,
      cause: "Respiratory failure",
    });
    expect(castMember(cast, "er-nurse").death).toBeUndefined();
  });

  it("never revives or replaces a death already recorded", () => {
    const once = withCastDeaths(createCast(1), [
      record({ castDeath: { voice: "er-nurse", cause: "First" } }),
    ]);
    const twice = withCastDeaths(once, [
      record({ day: 9, castDeath: { voice: "er-nurse", cause: "Second" } }),
    ]);
    expect(twice).toBe(once);
    expect(castMember(twice, "er-nurse").death).toEqual({ day: 3, cause: "First" });
  });

  it("attributes a document to its cast author and fills cast names", () => {
    const cast = createCast(1);
    const resolved = resolveCastEvent(
      cast,
      record({
        castVoice: "er-nurse",
        attribution: "Bellevue ward log",
        body: "{{cast:morgue-technician}} logged it.",
      }),
    );
    expect(resolved.attribution).toBe(
      `${castMember(cast, "er-nurse").name.display}, Bellevue ward log`,
    );
    expect(resolved.body).toBe(`${castMember(cast, "morgue-technician").name.display} logged it.`);
  });

  it("leaves a record without a cast author untouched", () => {
    const cast = createCast(1);
    const plain = record({ attribution: "City Emergency desk" });
    expect(resolveCastEvent(cast, plain)).toBe(plain);
  });
});
