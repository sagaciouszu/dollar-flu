import { describe, expect, it } from "vitest";
import { commandIntegrityOf } from "@/lib/integrity";

const base = { strain: 0, trustGovernment: 0.8, guardStrength: 0 };

describe("commandIntegrityOf", () => {
  it("is firm in a calm city with a trusted desk", () => {
    const read = commandIntegrityOf(base);
    expect(read.band).toBe("firm");
    expect(read.value).toBeGreaterThanOrEqual(70);
  });

  it("falls with strain, with low trust and with the stage", () => {
    expect(commandIntegrityOf({ ...base, strain: 80 }).value).toBeLessThan(
      commandIntegrityOf(base).value,
    );
    expect(commandIntegrityOf({ ...base, trustGovernment: 0.1 }).value).toBeLessThan(
      commandIntegrityOf(base).value,
    );
    expect(commandIntegrityOf({ ...base, guardStrength: 1 }).value).toBeLessThan(
      commandIntegrityOf({ ...base, guardStrength: 0.45 }).value,
    );
  });

  it("names each band at its edge", () => {
    expect(commandIntegrityOf({ strain: 100, trustGovernment: 0, guardStrength: 1 }).band).toBe(
      "agenda",
    );
    expect(
      commandIntegrityOf({ strain: 80, trustGovernment: 0.25, guardStrength: 0.85 }).band,
    ).toBe("loose");
    expect(commandIntegrityOf({ strain: 50, trustGovernment: 0.5, guardStrength: 0.7 }).band).toBe(
      "strained",
    );
  });
});
