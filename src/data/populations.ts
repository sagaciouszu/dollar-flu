import countryData from "@/data/countries.json";
import type { PopulationRow } from "@/sim/types";

/**
 * Name/geometry for internal nodes that never appear as population rows.
 * geoKey matches the feature id of the source geometry (world-atlas numeric
 * ISO code for countries, FIPS for states, borough code for NYC).
 */
export const PATCH_META: Record<string, { name?: string; geoKey?: string }> = {
  WORLD: { name: "World" },
  US: { name: "United States", geoKey: "840" },
  "US-NY": { name: "New York", geoKey: "36" },
  "US-NY-NYC": { name: "New York City" },
};

const COUNTRY_ROWS: PopulationRow[] = countryData
  .filter((country) => country.id !== "US")
  .map((country) => ({
    id: country.id,
    name: country.name,
    population: country.population,
    geoKey: country.numeric ?? undefined,
  }));

// 2020 census populations; FIPS code as geoKey. New York is expanded below.
const US_STATE_ROWS: PopulationRow[] = (
  [
    ["US-AL", "01", "Alabama", 5_024_279],
    ["US-AK", "02", "Alaska", 733_391],
    ["US-AZ", "04", "Arizona", 7_151_502],
    ["US-AR", "05", "Arkansas", 3_011_524],
    ["US-CA", "06", "California", 39_538_223],
    ["US-CO", "08", "Colorado", 5_773_714],
    ["US-CT", "09", "Connecticut", 3_605_944],
    ["US-DE", "10", "Delaware", 989_948],
    ["US-DC", "11", "District of Columbia", 689_545],
    ["US-FL", "12", "Florida", 21_538_187],
    ["US-GA", "13", "Georgia", 10_711_908],
    ["US-HI", "15", "Hawaii", 1_455_271],
    ["US-ID", "16", "Idaho", 1_839_106],
    ["US-IL", "17", "Illinois", 12_812_508],
    ["US-IN", "18", "Indiana", 6_785_528],
    ["US-IA", "19", "Iowa", 3_190_369],
    ["US-KS", "20", "Kansas", 2_937_880],
    ["US-KY", "21", "Kentucky", 4_505_836],
    ["US-LA", "22", "Louisiana", 4_657_757],
    ["US-ME", "23", "Maine", 1_362_359],
    ["US-MD", "24", "Maryland", 6_177_224],
    ["US-MA", "25", "Massachusetts", 7_029_917],
    ["US-MI", "26", "Michigan", 10_077_331],
    ["US-MN", "27", "Minnesota", 5_706_494],
    ["US-MS", "28", "Mississippi", 2_961_279],
    ["US-MO", "29", "Missouri", 6_154_913],
    ["US-MT", "30", "Montana", 1_084_225],
    ["US-NE", "31", "Nebraska", 1_961_504],
    ["US-NV", "32", "Nevada", 3_104_614],
    ["US-NH", "33", "New Hampshire", 1_377_529],
    ["US-NJ", "34", "New Jersey", 9_288_994],
    ["US-NM", "35", "New Mexico", 2_117_522],
    ["US-NC", "37", "North Carolina", 10_439_388],
    ["US-ND", "38", "North Dakota", 779_094],
    ["US-OH", "39", "Ohio", 11_799_448],
    ["US-OK", "40", "Oklahoma", 3_959_353],
    ["US-OR", "41", "Oregon", 4_237_256],
    ["US-PA", "42", "Pennsylvania", 13_002_700],
    ["US-RI", "44", "Rhode Island", 1_097_379],
    ["US-SC", "45", "South Carolina", 5_118_425],
    ["US-SD", "46", "South Dakota", 886_667],
    ["US-TN", "47", "Tennessee", 6_910_840],
    ["US-TX", "48", "Texas", 29_145_505],
    ["US-UT", "49", "Utah", 3_271_616],
    ["US-VT", "50", "Vermont", 643_077],
    ["US-VA", "51", "Virginia", 8_631_393],
    ["US-WA", "53", "Washington", 7_705_281],
    ["US-WV", "54", "West Virginia", 1_793_716],
    ["US-WI", "55", "Wisconsin", 5_893_718],
    ["US-WY", "56", "Wyoming", 576_851],
  ] as const
).map(([id, fips, name, population]) => ({
  id,
  name,
  population,
  geoKey: fips,
}));

const NY_STATE_POPULATION = 20_201_249;

// Borough estimates (2020s); borough codes match NYC Open Data.
const NYC_BOROUGH_ROWS: PopulationRow[] = [
  {
    id: "US-NY-NYC-MN",
    name: "Manhattan",
    population: 1_597_451,
    geoKey: "MN",
  },
  { id: "US-NY-NYC-BX", name: "Bronx", population: 1_356_476, geoKey: "BX" },
  { id: "US-NY-NYC-BK", name: "Brooklyn", population: 2_561_225, geoKey: "BK" },
  { id: "US-NY-NYC-QN", name: "Queens", population: 2_252_196, geoKey: "QN" },
  {
    id: "US-NY-NYC-SI",
    name: "Staten Island",
    population: 495_747,
    geoKey: "SI",
  },
];

const NYC_POPULATION = NYC_BOROUGH_ROWS.reduce((acc, row) => acc + row.population, 0);

const REST_OF_NY_ROW: PopulationRow = {
  id: "US-NY-REST",
  name: "Rest of New York",
  population: NY_STATE_POPULATION - NYC_POPULATION,
};

export const POPULATION_ROWS: PopulationRow[] = [
  ...COUNTRY_ROWS,
  ...US_STATE_ROWS,
  ...NYC_BOROUGH_ROWS,
  REST_OF_NY_ROW,
];
