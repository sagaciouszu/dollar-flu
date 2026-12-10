import { TRUST_BANDS, trustBand } from "@/lib/trust";

it("maps trust onto its band", () => {
  expect(trustBand(1).label).toBe("Firm");
  expect(trustBand(0.75).label).toBe("Firm");
  expect(trustBand(0.5).label).toBe("Steady");
  expect(trustBand(0.3).label).toBe("Wavering");
  expect(trustBand(0.24).label).toBe("Brittle");
  expect(trustBand(-1).label).toBe("Brittle");
});

it("orders the bands from high trust to low", () => {
  const mins = TRUST_BANDS.map((band) => band.min);
  expect([...mins].sort((a, b) => b - a)).toEqual(mins);
});
