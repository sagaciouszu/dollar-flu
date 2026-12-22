import { expect, it } from "vitest";
import { SEVERITY_META } from "@/components/shd/kit/severity";
import type { EventSeverity } from "@/sim/types";

const SEVERITIES: EventSeverity[] = ["info", "warning", "danger", "success"];

// Both maps derive from SEVERITY_META, so comparing them to it is tautological
// now. What still earns a test: one mark and one word per meaning.
it("gives every severity its own glyph and its own word", () => {
  const glyphs = SEVERITIES.map((severity) => SEVERITY_META[severity].glyph);
  const words = SEVERITIES.map((severity) => SEVERITY_META[severity].word);
  expect(new Set(glyphs).size).toBe(glyphs.length);
  expect(new Set(words).size).toBe(words.length);
});
