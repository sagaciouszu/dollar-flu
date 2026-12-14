import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CompareTable } from "@/components/sandbox/ComparePanel";
import type { CompareResult } from "@/lib/compare";

const result: CompareResult = {
  a: {
    peakHospitalized: 1200,
    deaths: 100,
    attackRate: 0.5,
    daysToPeak: 30,
    contained: false,
    hospitalizedSeries: [1, 2, 3],
  },
  b: {
    peakHospitalized: 800,
    deaths: 80,
    attackRate: 0.4,
    daysToPeak: 25,
    contained: false,
    hospitalizedSeries: [1, 1, 2],
  },
  deltas: { deathsAverted: 20, peakReduction: 400, attackRateDelta: 0.1 },
};

it("labels each metric once, between the A and B values", () => {
  render(<CompareTable result={result} aLabel="No response" bLabel="Aggressive" />);
  // getByText throws when a label repeats, so this is the one-home assertion.
  expect(screen.getByText("Peak hospitalized")).toBeInTheDocument();
  expect(screen.getByText("Deaths")).toBeInTheDocument();
  expect(screen.getByText("Attack rate")).toBeInTheDocument();
  for (const column of ["A", "Δ", "B"]) {
    expect(screen.getByRole("columnheader", { name: column })).toBeInTheDocument();
  }
  // The delta is B minus A: fewer deaths and a lower peak read negative.
  expect(screen.getByText("−20")).toBeInTheDocument();
  expect(screen.getByText("−400")).toBeInTheDocument();
  expect(screen.getByText("−10.0 pts")).toBeInTheDocument();
});

it("names both runs in one legend", () => {
  render(<CompareTable result={result} aLabel="No response" bLabel="Aggressive" />);
  expect(screen.getAllByText(/no response/i)).toHaveLength(1);
  expect(screen.getAllByText(/aggressive/i)).toHaveLength(1);
  expect(screen.getAllByText(/solid/i)).toHaveLength(1);
  expect(screen.getAllByText(/dashed/i)).toHaveLength(1);
});
