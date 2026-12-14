/**
 * The Division (2016) Dark Zone, as a [lon, lat] ring.
 *
 * Anchored on the Manhattan street grid, and every exterior ring is
 * normalized to CLOCKWISE winding, which is what d3-geo requires for a
 * polygon smaller than a hemisphere: a counter-clockwise ring is projected as
 * the rest of the sphere, which paints the whole map instead of the zone.
 *
 * The zone keeps DZ09 (59th-65th) inside Central Park's southern section,
 * matching the source metadata's playspace note.
 */
export interface DivisionZone {
  id: string;
  name: string;
  short: string;
  points: [number, number][];
  /** Where the zone name sits. */
  label: [number, number];
}

export const DARK_ZONE_OUTLINE: [number, number][] = [
  [-73.97873, 40.77242],
  [-73.97028, 40.76803],
  [-73.97301, 40.76428],
  [-73.97492, 40.76167],
  [-73.97812, 40.75728],
  [-73.98089, 40.75348],
  [-73.98456, 40.74844],
  [-73.99062, 40.75099],
  [-73.98695, 40.75604],
  [-73.98417, 40.75984],
  [-73.98098, 40.76422],
  [-73.98382, 40.76542],
  [-73.98188, 40.76808],
  [-73.97873, 40.77242],
];

export const DARK_ZONE_ZONE: DivisionZone = {
  id: "darkzone",
  name: "Dark Zone",
  short: "DARK ZONE",
  label: [-73.98031, 40.76084],
  points: DARK_ZONE_OUTLINE,
};
