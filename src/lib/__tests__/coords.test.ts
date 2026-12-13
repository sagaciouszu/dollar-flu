import { describe, expect, it } from "vitest";
import { formatCoord } from "@/lib/coords";

describe("formatCoord", () => {
  it("stamps a place with hemisphere letters", () => {
    expect(formatCoord(-73.98113, 40.75994)).toBe("40.7599N 73.9811W");
  });
  it("keeps the sign in the hemisphere, not the number", () => {
    expect(formatCoord(151.2093, -33.8688)).toBe("33.8688S 151.2093E");
  });
});
