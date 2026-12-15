import { render } from "@testing-library/react";
import {
  glyphName,
  MIN_GLYPH_SIZE,
  RESOURCE_CONCEPTS,
  RESOURCE_GLYPHS,
  ResourceGlyph,
  STAT_LABEL_CONCEPTS,
  statConcept,
} from "@/lib/resource-glyphs";

describe("resource glyph vocabulary", () => {
  it("maps every concept to exactly one icon and one spoken name", () => {
    expect(Object.keys(RESOURCE_GLYPHS).sort()).toEqual([...RESOURCE_CONCEPTS].sort());
    const icons = new Set(RESOURCE_CONCEPTS.map((concept) => RESOURCE_GLYPHS[concept].icon));
    const names = new Set(RESOURCE_CONCEPTS.map((concept) => RESOURCE_GLYPHS[concept].name));
    expect(icons.size).toBe(RESOURCE_CONCEPTS.length);
    expect(names.size).toBe(RESOURCE_CONCEPTS.length);
    for (const concept of RESOURCE_CONCEPTS) {
      expect(glyphName(concept)).toBe(RESOURCE_GLYPHS[concept].name);
    }
  });

  it("keeps every stat label alias inside the vocabulary", () => {
    const known = new Set<string>(RESOURCE_CONCEPTS);
    for (const [label, concept] of Object.entries(STAT_LABEL_CONCEPTS)) {
      expect(known.has(concept), label).toBe(true);
      expect(statConcept(label)).toBe(concept);
    }
    expect(statConcept("Households")).toBeNull();
  });

  it("renders a decorative glyph at the 12px floor", () => {
    const { container } = render(<ResourceGlyph concept="beds" size={4} />);
    const glyph = container.querySelector('[data-glyph="beds"]');
    expect(glyph).not.toBeNull();
    expect(glyph).toHaveAttribute("aria-hidden", "true");
    expect(glyph).toHaveAttribute("data-glyph-name", "beds");
    expect(Number(glyph?.getAttribute("width"))).toBeGreaterThanOrEqual(MIN_GLYPH_SIZE);
  });
});
