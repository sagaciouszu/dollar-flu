import { expect, it } from "vitest";
import { SEV_GLYPH, SEV_WORD } from "@/components/period/periodChrome";
import { SEVERITY_META } from "@/components/shd/kit/severity";
import type { EventSeverity } from "@/sim/types";

const SEVERITIES: EventSeverity[] = ["info", "warning", "danger", "success"];

it("speaks one severity language across the kit and the desk", () => {
  for (const severity of SEVERITIES) {
    expect(SEV_GLYPH[severity]).toBe(SEVERITY_META[severity].glyph);
    expect(SEV_WORD[severity]).toBe(SEVERITY_META[severity].word);
  }
  // One mark per meaning: info and success must not share a glyph.
  const glyphs = SEVERITIES.map((severity) => SEVERITY_META[severity].glyph);
  expect(new Set(glyphs).size).toBe(glyphs.length);
});
