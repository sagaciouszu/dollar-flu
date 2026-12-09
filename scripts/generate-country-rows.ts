/**
 * Regenerates src/data/countries.json.
 *
 * Sources:
 * - world-countries (dev dependency): ISO 3166 numeric code (ccn3), alpha-2 (cca2) and common name.
 * - World Bank API: population 2023 (SP.POP.TOTL) joined by ISO alpha-2/a3.
 *
 * Run: bun scripts/generate-country-rows.ts
 */
import countries from "world-countries";

const WB = "https://api.worldbank.org/v2";

interface WbCountry {
  id: string;
  iso2Code: string;
  name: string;
  region: { id: string };
}

interface WbPopRow {
  country: { id: string };
  countryiso3code?: string;
  value: number | null;
}

const countryRes = (await (await fetch(`${WB}/country?format=json&per_page=400`)).json()) as [
  unknown,
  WbCountry[],
];
const popRes = (await (
  await fetch(`${WB}/country/all/indicator/SP.POP.TOTL?format=json&date=2023&per_page=400`)
).json()) as [unknown, WbPopRow[]];

const wbCountries = countryRes[1].filter((c) => c.region.id !== "NA");
const iso2ToIso3 = new Map(wbCountries.map((c) => [c.iso2Code, c.id]));
const popByIso3 = new Map(popRes[1].map((r) => [r.countryiso3code ?? r.country.id, r.value]));

const FALLBACK_POPULATION = 100_000;

// Territories the World Bank does not report, with explicit estimates instead of the fallback.
const OVERRIDES: Record<string, number> = {
  TW: 23_400_000,
  RE: 880_000,
  GP: 380_000,
  MQ: 360_000,
  GF: 310_000,
  YT: 320_000,
  EH: 600_000,
  JE: 105_000,
  GG: 65_000,
  VA: 800,
  AQ: 1_000,
};

const rows = countries.map((c) => {
  const iso3 = iso2ToIso3.get(c.cca2);
  const population =
    OVERRIDES[c.cca2] ?? (iso3 ? popByIso3.get(iso3) : null) ?? FALLBACK_POPULATION;
  return {
    id: c.cca2,
    numeric: c.ccn3 ?? null,
    name: c.name.common,
    population,
  };
});

await Bun.write("src/data/countries.json", `${JSON.stringify(rows, null, 2)}\n`);

const missing = rows.filter((r) => r.population === FALLBACK_POPULATION).map((r) => r.id);
console.log(`wrote ${rows.length} countries; fallback population for: ${missing.join(", ")}`);
