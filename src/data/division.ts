/**
 * The Division (2016) playspace and Dark Zone, as [lon, lat] rings.
 *
 * The Dark Zone sectors and outline come from the community boundary file
 * division1-darkzone.geojson (real-world Manhattan, WGS84); the outline is the
 * union of the nine sector polygons. The playspace ring is an approximation
 * from community overlays of the in-game map on Manhattan: the in-game border
 * is simplified, so it follows the major streets rather than every notch.
 */
export interface DivisionZone {
  id: string;
  name: string;
  short: string;
  points: [number, number][];
  /** Where the zone name sits, kept off the other zone's label. */
  label: [number, number];
}

export interface DarkZoneSector {
  id: string;
  address: string;
  points: [number, number][];
}

/** Base-game playspace: Midtown from the Hudson to the East River, 14th St to 57th St. */
export const DIVISION_PLAYSPACE: DivisionZone = {
  id: "playspace",
  name: "Division 1 playspace",
  short: "DIVISION 1 // PLAYSPACE",
  label: [-73.992, 40.7355],
  points: [
    [-74.0135, 40.7415],
    [-74.009, 40.7475],
    [-74.0055, 40.7545],
    [-74.004, 40.7605],
    [-74.0035, 40.769],
    [-73.963, 40.7605],
    [-73.9635, 40.7602],
    [-73.9682, 40.7505],
    [-73.9695, 40.744],
    [-73.9715, 40.7375],
    [-73.9715, 40.729],
    [-73.9705, 40.7215],
    [-73.9735, 40.7215],
    [-73.9925, 40.7245],
    [-73.9895, 40.7345],
    [-74.003, 40.7386],
  ],
};

export const DARK_ZONE_SECTORS: DarkZoneSector[] = [
  {
    id: "DZ01",
    address: "34th St to 42nd St, between 6th Ave and 7th Ave",
    points: [
      [-73.9889, 40.7484],
      [-73.9857, 40.7484],
      [-73.9823, 40.7537],
      [-73.9855, 40.7537],
      [-73.9889, 40.7484],
    ],
  },
  {
    id: "DZ02",
    address: "34th St to 42nd St, between 5th Ave and 6th Ave",
    points: [
      [-73.9857, 40.7484],
      [-73.9825, 40.7484],
      [-73.9791, 40.7537],
      [-73.9823, 40.7537],
      [-73.9857, 40.7484],
    ],
  },
  {
    id: "DZ03",
    address: "42nd St to 48th St, between 6th Ave and 7th Ave",
    points: [
      [-73.9855, 40.7537],
      [-73.9823, 40.7537],
      [-73.9789, 40.759],
      [-73.9821, 40.759],
      [-73.9855, 40.7537],
    ],
  },
  {
    id: "DZ04",
    address: "42nd St to 48th St, between 5th Ave and 6th Ave",
    points: [
      [-73.9823, 40.7537],
      [-73.9791, 40.7537],
      [-73.9757, 40.759],
      [-73.9789, 40.759],
      [-73.9823, 40.7537],
    ],
  },
  {
    id: "DZ05",
    address: "48th St to 55th St, between 6th Ave and 7th Ave",
    points: [
      [-73.9821, 40.759],
      [-73.9789, 40.759],
      [-73.9755, 40.7643],
      [-73.9787, 40.7643],
      [-73.9821, 40.759],
    ],
  },
  {
    id: "DZ06",
    address: "48th St to 55th St, between 5th Ave and 6th Ave",
    points: [
      [-73.9789, 40.759],
      [-73.9757, 40.759],
      [-73.9723, 40.7643],
      [-73.9755, 40.7643],
      [-73.9789, 40.759],
    ],
  },
  {
    id: "DZ07",
    address:
      "55th St to 59th St (Central Park South), between Central Park West (8th Ave) and 7th Ave",
    points: [
      [-73.9787, 40.7643],
      [-73.9755, 40.7643],
      [-73.974, 40.768],
      [-73.9818, 40.768],
      [-73.9787, 40.7643],
    ],
  },
  {
    id: "DZ08",
    address: "55th St to 59th St (Central Park South), between 5th Ave and Central Park West",
    points: [
      [-73.9755, 40.7643],
      [-73.9723, 40.7643],
      [-73.973, 40.768],
      [-73.974, 40.768],
      [-73.9755, 40.7643],
    ],
  },
  {
    id: "DZ09",
    address:
      "59th St (Central Park South) to 65th St, between 5th Ave and Central Park West (8th Ave)",
    points: [
      [-73.974, 40.768],
      [-73.973, 40.768],
      [-73.9708, 40.7735],
      [-73.9795, 40.7735],
      [-73.9818, 40.768],
      [-73.974, 40.768],
    ],
  },
];

/** Outer boundary of the nine sectors, derived by cancelling shared edges. */
export const DARK_ZONE_OUTLINE: [number, number][] = [
  [-73.9889, 40.7484],
  [-73.9857, 40.7484],
  [-73.9825, 40.7484],
  [-73.9791, 40.7537],
  [-73.9757, 40.759],
  [-73.9723, 40.7643],
  [-73.973, 40.768],
  [-73.9708, 40.7735],
  [-73.9795, 40.7735],
  [-73.9818, 40.768],
  [-73.9787, 40.7643],
  [-73.9821, 40.759],
  [-73.9855, 40.7537],
  [-73.9889, 40.7484],
];

export const DARK_ZONE_ZONE: DivisionZone = {
  id: "darkzone",
  name: "Dark Zone",
  short: "DARK ZONE",
  label: [-73.9785, 40.7635],
  points: DARK_ZONE_OUTLINE,
};

export const DIVISION_ZONES: DivisionZone[] = [DIVISION_PLAYSPACE, DARK_ZONE_ZONE];
