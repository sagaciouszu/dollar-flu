import {
  DOCUMENT_FORMS,
  EVENT_DOCUMENT_KINDS,
  isEventDocumentKind,
  lintDocument,
} from "@/sim/model/documents";

const GRAFFITI = "ELEVEN BLOCKS DARK\nTHE DEPOT TOO\nwe walked. west is worse.";
const VOICEMAIL =
  "[22:41] This is Elena Contreras. My father is in your waiting room, the one with the green coat. He is eighty-one.\n[22:47] His pills are in a bag with his address in it. The white one is his heart pill. One pill.\n[call ended] 0:38.";
const NEWSPAPER =
  "Feeder fault darkens Grand Concourse\nBy June Park.\nA burned splice at the Grand Concourse substation left about four thousand customers without power on Wednesday night, Con Edison said. Lincoln Hospital shares the circuit and is running on a rented generator, a hospital spokeswoman said. A Con Edison crew at the vault asked for cable and a second tester at 18:50. The utility would not say when the residential blocks would return.";

describe("event documents", () => {
  it("declares the five existing forms and the three new ones", () => {
    expect(EVENT_DOCUMENT_KINDS).toEqual([
      "posted",
      "log",
      "diary",
      "broadcast",
      "echo",
      "graffiti",
      "voicemail",
      "newspaper",
    ]);
    for (const kind of EVENT_DOCUMENT_KINDS) {
      expect(DOCUMENT_FORMS[kind].kind).toBe(kind);
      expect(DOCUMENT_FORMS[kind].register).toBe("human");
      expect(DOCUMENT_FORMS[kind].label.length).toBeGreaterThan(0);
    }
  });

  it("recognises only declared kinds", () => {
    expect(isEventDocumentKind("graffiti")).toBe(true);
    expect(isEventDocumentKind("newspaper")).toBe(true);
    expect(isEventDocumentKind("memo")).toBe(false);
    expect(isEventDocumentKind("")).toBe(false);
  });

  it("gives each new form its own shape", () => {
    expect(DOCUMENT_FORMS.graffiti.shape).toBe("spray");
    expect(DOCUMENT_FORMS.voicemail.shape).toBe("transcript");
    expect(DOCUMENT_FORMS.newspaper.shape).toBe("column");
  });

  it("passes one sample per new kind", () => {
    expect(lintDocument("graffiti", GRAFFITI)).toEqual([]);
    expect(lintDocument("voicemail", VOICEMAIL)).toEqual([]);
    expect(lintDocument("newspaper", NEWSPAPER)).toEqual([]);
  });

  it("holds each form to its length budget", () => {
    expect(lintDocument("graffiti", "too short")).not.toEqual([]);
    expect(
      lintDocument("graffiti", Array.from({ length: 60 }, () => "wall").join(" ")),
    ).not.toEqual([]);
    expect(lintDocument("newspaper", "Headline only")).not.toEqual([]);
  });

  it("rejects an empty document", () => {
    expect(lintDocument("posted", "   ")).toEqual(["empty document"]);
  });

  it("requires a voicemail to carry a timestamp", () => {
    expect(lintDocument("voicemail", Array.from({ length: 30 }, () => "hello").join(" "))).toEqual([
      "voicemail without a timestamp",
    ]);
  });

  it("limits graffiti to six lines", () => {
    const wall = Array.from({ length: 7 }, () => "line").join("\n");
    expect(lintDocument("graffiti", wall)).toContain("graffiti over six lines");
  });
});
