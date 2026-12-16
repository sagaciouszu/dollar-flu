import {
  CAST_VOICES,
  castMember,
  createCast,
  fillCastNames,
  killCastMember,
  livingCast,
  nameFor,
} from "@/sim/model/cast";

const SEED = 20251215;

describe("cast", () => {
  afterEach(() => vi.restoreAllMocks());

  it("declares twenty-four vocational voices with a job, group and diction profile", () => {
    expect(CAST_VOICES).toHaveLength(24);
    expect(new Set(CAST_VOICES.map((voice) => voice.id)).size).toBe(24);
    for (const voice of CAST_VOICES) {
      expect(voice.job.length).toBeGreaterThan(0);
      expect(voice.group.length).toBeGreaterThan(0);
      expect(voice.diction.length).toBeGreaterThan(0);
    }
  });

  it("names every voice from the seed and the voice id, never from chance or the clock", () => {
    const random = vi.spyOn(Math, "random");
    const now = vi.spyOn(Date, "now");
    const first = createCast(SEED);
    expect(random).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
    expect(createCast(SEED)).toEqual(first);
    for (const member of first.members) expect(member.name).toEqual(nameFor(SEED, member.id));
  });

  it("keeps every name unique inside a roster across seeds", () => {
    for (let seed = 0; seed < 100; seed++) {
      const names = createCast(seed).members.map((member) => member.name.display);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("gives different seeds different casts", () => {
    expect(createCast(SEED)).not.toEqual(createCast(SEED + 1));
  });

  it("does not depend on the order the voices are asked for", () => {
    const baseline = createCast(SEED);
    for (const voice of [...CAST_VOICES].reverse()) nameFor(SEED, voice.id);
    expect(createCast(SEED)).toEqual(baseline);
  });

  it("keeps the cast the same through the run", () => {
    const opened = createCast(SEED);
    const later = createCast(SEED);
    expect(later).toEqual(opened);
    expect(later.members.map((member) => member.name.display)).toEqual(
      opened.members.map((member) => member.name.display),
    );
  });

  it("records a death with its day and cause and never replaces the member", () => {
    const cast = createCast(SEED);
    const target = cast.members[4];
    const after = killCastMember(cast, target.id, { day: 12, cause: "Line of duty" });
    const member = castMember(after, target.id);
    expect(member.name).toEqual(target.name);
    expect(member.death).toEqual({ day: 12, cause: "Line of duty" });
    expect(after.members).toHaveLength(cast.members.length);
    expect(after.members.map((entry) => entry.name.display)).toEqual(
      cast.members.map((entry) => entry.name.display),
    );
    expect(livingCast(after).some((entry) => entry.id === target.id)).toBe(false);
  });

  it("keeps a death permanent and never renames or re-draws the dead", () => {
    const cast = createCast(SEED);
    const target = cast.members[0];
    const once = killCastMember(cast, target.id, { day: 3, cause: "Infection" });
    const twice = killCastMember(once, target.id, { day: 9, cause: "Something else" });
    expect(twice).toBe(once);
    expect(castMember(twice, target.id)).toEqual(castMember(once, target.id));
    expect(castMember(twice, target.id).name).toEqual(target.name);
    expect(nameFor(SEED, target.id)).toEqual(target.name);
  });

  it("is the same across runs unless a member died", () => {
    const first = createCast(SEED);
    const second = createCast(SEED);
    expect(second).toEqual(first);
    const third = killCastMember(second, second.members[2].id, { day: 5, cause: "Infection" });
    const changed = third.members.filter(
      (member, index) => JSON.stringify(member) !== JSON.stringify(first.members[index]),
    );
    expect(changed).toHaveLength(1);
    expect(changed[0].name).toEqual(first.members[2].name);
    expect(changed[0].death).toBeDefined();
  });

  it("rejects a death day that is not a whole day", () => {
    const cast = createCast(SEED);
    expect(() => killCastMember(cast, cast.members[0].id, { day: -1, cause: "x" })).toThrow();
    expect(() => killCastMember(cast, cast.members[0].id, { day: 1.5, cause: "x" })).toThrow();
  });

  it("fills a cast token with the run's own name", () => {
    const cast = createCast(SEED);
    const nurse = castMember(cast, "er-nurse").name.display;
    expect(fillCastNames("Signed, {{cast:er-nurse}}.", cast)).toBe("Signed, " + nurse + ".");
    expect(() => fillCastNames("{{cast:nobody}}", cast)).toThrow();
  });
});
