import { describe, expect, it } from "vitest";
import { globeTurn } from "@/lib/motion";

describe("globeTurn", () => {
  it("idles and eases when motion is allowed", () => {
    expect(globeTurn(false, false)).toBe("idle");
    expect(globeTurn(false, true)).toBe("ease");
  });
  it("does not animate when reduced motion is set", () => {
    expect(globeTurn(true, false)).toBe("still");
    // A selected place still lands, it just does not travel there.
    expect(globeTurn(true, true)).toBe("snap");
  });
});
