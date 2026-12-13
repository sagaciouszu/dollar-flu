import { describe, expect, it } from "vitest";
import { keybindsFor } from "@/lib/keybinds";

describe("keybindsFor", () => {
  it("swaps the speed ladder for order keys when a dossier has orders", () => {
    const withOrders = keybindsFor({ mapFocused: false, selected: null, hasOrders: true });
    const keys = withOrders.map((item) => item.key);
    expect(keys).toContain("1-3");
    expect(keys).toContain("0");
    expect(keys).not.toContain("1-4");
    const without = keybindsFor({ mapFocused: false, selected: null, hasOrders: false });
    expect(without.map((item) => item.key)).toContain("1-4");
  });
  it("distinguishes holding the clock from holding an event", () => {
    const items = keybindsFor({ mapFocused: false, selected: null, hasOrders: true });
    expect(items.find((item) => item.key === "SPACE")?.label).toBe("HOLD CLOCK");
    expect(items.find((item) => item.key === "0")?.label).toBe("HOLD EVENT");
  });
  it("names the escape action by context", () => {
    const focused = keybindsFor({ mapFocused: true, selected: "US-NY", hasOrders: false });
    expect(focused.some((item) => item.label === "EXIT FOCUS")).toBe(true);
    const selected = keybindsFor({ mapFocused: false, selected: "US-NY", hasOrders: false });
    expect(selected.some((item) => item.label === "CLEAR REGION")).toBe(true);
    const idle = keybindsFor({ mapFocused: false, selected: null, hasOrders: false });
    expect(idle.some((item) => item.label === "INSPECT REGION")).toBe(true);
  });
});
