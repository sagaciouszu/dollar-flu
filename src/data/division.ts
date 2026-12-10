/**
 * The Division (2016) playspace, West Side Pier and Dark Zone, as [lon, lat] rings.
 *
 * Geometry is anchored on the Manhattan street grid: the Census TIGER road
 * centrelines for 34th, 42nd, 48th, 55th, 59th and 65th Streets crossing 5th,
 * 6th, 7th and 8th Avenues / Central Park West, and the NYC borough shoreline
 * for the playspace. Every exterior ring is normalized to CLOCKWISE winding,
 * which is what d3-geo requires for a polygon smaller than a hemisphere: a
 * counter-clockwise ring is projected as the rest of the sphere, which paints
 * the whole map instead of the zone.
 *
 * The Dark Zone keeps DZ09 (59th-65th) inside Central Park's southern
 * section, matching the source metadata's playspace note.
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
/** Full persistent playspace: Midtown Manhattan, 34th to 65th St, Hudson to FDR/East River. */
export const DIVISION_PLAYSPACE: DivisionZone = {
  id: "playspace",
  name: "Division 1 playspace",
  short: "DIVISION 1 // PLAYSPACE",
  label: [-73.98113, 40.75994],
  points: [
    [-74.005326, 40.757193],
    [-74.00527894797891, 40.75802855492844],
    [-74.0050310513664, 40.758357016473305],
    [-74.00700358904015, 40.75923187034123],
    [-74.00650687640183, 40.75989203231737],
    [-74.00450483093914, 40.75908499655288],
    [-74.00380657835007, 40.759510731466186],
    [-74.00431889425076, 40.75991068576361],
    [-74.00366891453541, 40.75970596957674],
    [-74.00392854933564, 40.76000301972061],
    [-74.00233528130057, 40.7615437270018],
    [-74.00455641560922, 40.76252426502523],
    [-74.0022008207327, 40.76172843222664],
    [-74.00153309066981, 40.76264459812778],
    [-74.00361214794175, 40.7637770439099],
    [-74.001386036986, 40.762850095002065],
    [-74.00097308022016, 40.76342027172584],
    [-74.00314976988994, 40.76433288868739],
    [-74.00314652966799, 40.76473628138387],
    [-73.99962263458187, 40.76355908121064],
    [-73.99915098087908, 40.76420525958287],
    [-74.00228802371481, 40.76556154379539],
    [-74.00202454330335, 40.765893266570565],
    [-73.99888473174988, 40.76456937704867],
    [-73.9982709030835, 40.76555223341343],
    [-74.0015618057548, 40.76699649936847],
    [-74.00131469636004, 40.76725112005011],
    [-73.99806675905354, 40.76587188113588],
    [-73.99737808447966, 40.76682338587715],
    [-74.00064950530418, 40.76824523610574],
    [-74.00038586489076, 40.76850419593204],
    [-73.99715588949212, 40.76712869617297],
    [-73.9964571540504, 40.76809881579582],
    [-73.99973590247853, 40.7695061773317],
    [-73.99947253734024, 40.76976421547192],
    [-73.99707176039311, 40.76873264357703],
    [-73.99657126439577, 40.769424568274005],
    [-73.99902682832902, 40.77046327298224],
    [-73.99876206914315, 40.77082505670939],
    [-73.99631327022085, 40.76979883633659],
    [-73.99542474436302, 40.771031615168134],
    [-73.99589990100937, 40.77145029858229],
    [-73.99493501659009, 40.77146814607559],
    [-73.99707328169315, 40.77254286890211],
    [-73.9968729144914, 40.77281748122877],
    [-73.99477407930823, 40.77192954753038],
    [-73.99444501293384, 40.77237712658849],
    [-73.99612087994667, 40.773275391093186],
    [-73.99416328456306, 40.772487191021455],
    [-73.99383108203092, 40.77293178785083],
    [-73.99617945997379, 40.77398695435169],
    [-73.9939369418221, 40.77317951096707],
    [-73.99226708903541, 40.77511603385873],
    [-73.99238604296033, 40.775557179922245],
    [-73.99092717414969, 40.77756687876315],
    [-73.991376, 40.776949],
    [-73.955055, 40.761606],
    [-73.95918103286087, 40.75785611105263],
    [-73.97094062960419, 40.74447144402558],
    [-73.97070317531687, 40.74399049490893],
    [-73.97135752941868, 40.743838455359636],
    [-73.971589, 40.743017],
    [-74.005326, 40.757193],
  ],
};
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
    address: "34th St to 42nd St, between 6th and 7th Ave",
    points: [
      [-73.99062, 40.75099],
      [-73.98695, 40.75604],
      [-73.98412, 40.75484],
      [-73.98778, 40.74977],
      [-73.99062, 40.75099],
    ],
  },
  {
    id: "DZ02",
    name: "Midtown East / Madison Ave SE",
    address: "34th St to 42nd St, between 5th and 6th Ave",
    points: [
      [-73.98778, 40.74977],
      [-73.98412, 40.75484],
      [-73.98089, 40.75348],
      [-73.98456, 40.74844],
      [-73.98778, 40.74977],
    ],
  },
  {
    id: "DZ03",
    name: "Times Square / Theater District SW",
    address: "42nd St to 48th St, between 6th and 7th Ave",
    points: [
      [-73.98695, 40.75604],
      [-73.98417, 40.75984],
      [-73.98134, 40.75865],
      [-73.98412, 40.75484],
      [-73.98695, 40.75604],
    ],
  },
  {
    id: "DZ04",
    name: "Rockefeller Center / Diamond District",
    address: "42nd St to 48th St, between 5th and 6th Ave",
    points: [
      [-73.98412, 40.75484],
      [-73.98134, 40.75865],
      [-73.97812, 40.75728],
      [-73.98089, 40.75348],
      [-73.98412, 40.75484],
    ],
  },
  {
    id: "DZ05",
    name: "Midtown West / Columbus Circle Approach",
    address: "48th St to 55th St, between 6th and 7th Ave",
    points: [
      [-73.98417, 40.75984],
      [-73.98098, 40.76422],
      [-73.97814, 40.76302],
      [-73.98134, 40.75865],
      [-73.98417, 40.75984],
    ],
  },
  {
    id: "DZ06",
    name: "Plaza District / Midtown East North",
    address: "48th St to 55th St, between 5th and 6th Ave",
    points: [
      [-73.98134, 40.75865],
      [-73.97814, 40.76302],
      [-73.97492, 40.76167],
      [-73.97812, 40.75728],
      [-73.98134, 40.75865],
    ],
  },
  {
    id: "DZ07",
    name: "Central Park West / Upper West Side Border",
    address: "55th St to 59th St, between Central Park West and 7th Ave",
    points: [
      [-73.98382, 40.76542],
      [-73.98188, 40.76808],
      [-73.97908, 40.76688],
      [-73.98098, 40.76422],
      [-73.98382, 40.76542],
    ],
  },
  {
    id: "DZ08",
    name: "Central Park South / Plaza Border",
    address: "55th St to 59th St, between 5th Ave and 7th Ave",
    points: [
      [-73.98098, 40.76422],
      [-73.97908, 40.76688],
      [-73.97301, 40.76428],
      [-73.97492, 40.76167],
      [-73.98098, 40.76422],
    ],
  },
  {
    id: "DZ09",
    name: "Central Park Northwest / Upper West Side",
    address: "59th St to 65th St, between 5th Ave and Central Park West",
    points: [
      [-73.98188, 40.76808],
      [-73.97873, 40.77242],
      [-73.97028, 40.76803],
      [-73.97301, 40.76428],
      [-73.98188, 40.76808],
    ],
  },
];

/** Outer boundary of the nine sectors, traced along their shared street edges. */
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

export const DIVISION_ZONES: DivisionZone[] = [DIVISION_PLAYSPACE, DARK_ZONE_ZONE];
