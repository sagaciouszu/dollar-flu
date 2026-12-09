/**
 * The Division (2016) playspace, West Side Pier and Dark Zone, as [lon, lat] rings.
 *
 * Source: division1-complete-playspace.geojson (community boundary file,
 * WGS84 / EPSG:4326). Every exterior ring is normalized to CLOCKWISE
 * winding, which is what d3-geo requires for a polygon smaller than a
 * hemisphere: a counter-clockwise ring is projected as the rest of the
 * sphere, which paints the whole map instead of the zone.
 */
export interface DivisionZone {
  id: string;
  name: string;
  short: string;
  points: [number, number][];
  /** Where the zone name sits. */
  label: [number, number];
}

export interface DarkZoneSector {
  id: string;
  name: string;
  address: string;
  points: [number, number][];
}

/** Full persistent playspace: Midtown Manhattan, river to river. */
export const DIVISION_PLAYSPACE: DivisionZone = {
  id: "playspace",
  name: "Division 1 playspace",
  short: "DIVISION 1 // PLAYSPACE",
  label: [-73.9851, 40.7515],
  points: [
    [-74.0135, 40.748],
    [-74.0135, 40.7505],
    [-74.012, 40.752],
    [-74.011, 40.7535],
    [-74.0095, 40.755],
    [-74.008, 40.7565],
    [-74.0065, 40.758],
    [-74.005, 40.7595],
    [-74.0035, 40.761],
    [-74.002, 40.7625],
    [-74.001, 40.764],
    [-74.0, 40.7655],
    [-73.9995, 40.767],
    [-73.9995, 40.768],
    [-73.999, 40.7685],
    [-73.9985, 40.7685],
    [-73.998, 40.768],
    [-74.001, 40.768],
    [-73.9795, 40.7735],
    [-73.9708, 40.7735],
    [-73.973, 40.768],
    [-73.9755, 40.7643],
    [-73.9785, 40.7685],
    [-73.976, 40.7685],
    [-73.9735, 40.768],
    [-73.971, 40.767],
    [-73.9685, 40.7655],
    [-73.966, 40.7635],
    [-73.9635, 40.761],
    [-73.961, 40.758],
    [-73.9585, 40.7545],
    [-73.956, 40.7505],
    [-73.9545, 40.748],
    [-73.954, 40.748],
    [-73.9545, 40.7465],
    [-73.956, 40.7445],
    [-73.9585, 40.741],
    [-73.961, 40.7375],
    [-73.9635, 40.7345],
    [-73.966, 40.732],
    [-73.9685, 40.73],
    [-73.971, 40.7285],
    [-73.9735, 40.7275],
    [-73.976, 40.727],
    [-73.9785, 40.727],
    [-73.981, 40.7275],
    [-73.9835, 40.7285],
    [-73.986, 40.73],
    [-73.9885, 40.732],
    [-73.991, 40.7345],
    [-73.9935, 40.7375],
    [-73.996, 40.741],
    [-73.9985, 40.7445],
    [-74.001, 40.7465],
    [-74.0035, 40.748],
    [-74.006, 40.7485],
    [-74.0085, 40.748],
    [-74.011, 40.748],
    [-74.0135, 40.748],
  ],
};

/** West Side Pier: the TU 1.8 endgame PvE zone on the Hudson edge. */
export const WEST_SIDE_PIER: DivisionZone = {
  id: "pier",
  name: "West Side Pier",
  short: "WEST SIDE PIER",
  label: [-74.0053, 40.7608],
  points: [
    [-74.011, 40.748],
    [-74.011, 40.761],
    [-74.0085, 40.7635],
    [-74.006, 40.7655],
    [-74.0035, 40.767],
    [-74.001, 40.768],
    [-73.998, 40.768],
    [-73.9985, 40.7685],
    [-73.999, 40.7685],
    [-73.9995, 40.768],
    [-73.9995, 40.767],
    [-74.0, 40.7655],
    [-74.001, 40.764],
    [-74.002, 40.7625],
    [-74.0035, 40.761],
    [-74.005, 40.7595],
    [-74.0065, 40.758],
    [-74.008, 40.7565],
    [-74.0095, 40.755],
    [-74.011, 40.7535],
    [-74.012, 40.752],
    [-74.0135, 40.7505],
    [-74.0135, 40.748],
    [-74.011, 40.748],
  ],
};

export const DARK_ZONE_SECTORS: DarkZoneSector[] = [
  {
    id: "DZ01",
    name: "Herald Square / Garment District SW",
    address: "Herald Square / Garment District SW",
    points: [
      [-73.9889, 40.7484],
      [-73.9855, 40.7537],
      [-73.9823, 40.7537],
      [-73.9857, 40.7484],
      [-73.9889, 40.7484],
    ],
  },
  {
    id: "DZ02",
    name: "Midtown East / Madison Ave SE",
    address: "Midtown East / Madison Ave SE",
    points: [
      [-73.9857, 40.7484],
      [-73.9823, 40.7537],
      [-73.9791, 40.7537],
      [-73.9825, 40.7484],
      [-73.9857, 40.7484],
    ],
  },
  {
    id: "DZ03",
    name: "Times Square / Theater District SW",
    address: "Times Square / Theater District SW",
    points: [
      [-73.9855, 40.7537],
      [-73.9821, 40.759],
      [-73.9789, 40.759],
      [-73.9823, 40.7537],
      [-73.9855, 40.7537],
    ],
  },
  {
    id: "DZ04",
    name: "Rockefeller Center / Diamond District",
    address: "Rockefeller Center / Diamond District",
    points: [
      [-73.9823, 40.7537],
      [-73.9789, 40.759],
      [-73.9757, 40.759],
      [-73.9791, 40.7537],
      [-73.9823, 40.7537],
    ],
  },
  {
    id: "DZ05",
    name: "Midtown West / Columbus Circle Approach",
    address: "Midtown West / Columbus Circle Approach",
    points: [
      [-73.9821, 40.759],
      [-73.9787, 40.7643],
      [-73.9755, 40.7643],
      [-73.9789, 40.759],
      [-73.9821, 40.759],
    ],
  },
  {
    id: "DZ06",
    name: "Plaza District / Midtown East North",
    address: "Plaza District / Midtown East North",
    points: [
      [-73.9789, 40.759],
      [-73.9755, 40.7643],
      [-73.9723, 40.7643],
      [-73.9757, 40.759],
      [-73.9789, 40.759],
    ],
  },
  {
    id: "DZ07",
    name: "Central Park West / Upper West Side Border",
    address: "Central Park West / Upper West Side Border",
    points: [
      [-73.9787, 40.7643],
      [-73.9818, 40.768],
      [-73.974, 40.768],
      [-73.9755, 40.7643],
      [-73.9787, 40.7643],
    ],
  },
  {
    id: "DZ08",
    name: "Central Park South / Plaza Border",
    address: "Central Park South / Plaza Border",
    points: [
      [-73.9755, 40.7643],
      [-73.974, 40.768],
      [-73.973, 40.768],
      [-73.9723, 40.7643],
      [-73.9755, 40.7643],
    ],
  },
  {
    id: "DZ09",
    name: "Central Park Northwest / Upper West Side",
    address: "Central Park Northwest / Upper West Side",
    points: [
      [-73.974, 40.768],
      [-73.9818, 40.768],
      [-73.9795, 40.7735],
      [-73.9708, 40.7735],
      [-73.973, 40.768],
      [-73.974, 40.768],
    ],
  },
];

/** Outer boundary of the nine sectors, derived by cancelling shared edges. */
export const DARK_ZONE_OUTLINE: [number, number][] = [
  [-73.9889, 40.7484],
  [-73.9855, 40.7537],
  [-73.9821, 40.759],
  [-73.9787, 40.7643],
  [-73.9818, 40.768],
  [-73.9795, 40.7735],
  [-73.9708, 40.7735],
  [-73.973, 40.768],
  [-73.9723, 40.7643],
  [-73.9757, 40.759],
  [-73.9791, 40.7537],
  [-73.9825, 40.7484],
  [-73.9857, 40.7484],
  [-73.9889, 40.7484],
];

export const DARK_ZONE_ZONE: DivisionZone = {
  id: "darkzone",
  name: "Dark Zone",
  short: "DARK ZONE",
  label: [-73.9797, 40.7602],
  points: DARK_ZONE_OUTLINE,
};

export const DIVISION_ZONES: DivisionZone[] = [DIVISION_PLAYSPACE, DARK_ZONE_ZONE];
