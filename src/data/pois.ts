export interface Poi {
  id: string;
  name: string;
  kind: "airport" | "hub" | "hospital" | "vault";
  lon: number;
  lat: number;
}

/** Plain words beside a POI name: nobody should have to know what "Penn" is. */
export const POI_KIND_LABEL: Record<Poi["kind"], string> = {
  airport: "airport",
  hub: "transit hub",
  hospital: "hospital",
  vault: "cash vault",
};

export const NYC_POIS: Poi[] = [
  { id: "jfk", name: "JFK", kind: "airport", lon: -73.7781, lat: 40.6413 },
  { id: "lga", name: "LaGuardia", kind: "airport", lon: -73.874, lat: 40.7769 },
  { id: "times", name: "Times Sq", kind: "hub", lon: -73.9855, lat: 40.758 },
  { id: "penn", name: "Penn", kind: "hub", lon: -73.9935, lat: 40.7505 },
  { id: "gct", name: "Grand Central", kind: "hub", lon: -73.9772, lat: 40.7527 },
  { id: "bellevue", name: "Bellevue", kind: "hospital", lon: -73.978, lat: 40.7395 },
  { id: "sinai", name: "Mount Sinai", kind: "hospital", lon: -73.9776, lat: 40.79 },
  { id: "vault", name: "Cash vault", kind: "vault", lon: -74.0095, lat: 40.7088 },
];

/**
 * Abel's Department Store in The Division is modelled on the Century 21
 * department store at 22 Cortlandt St, across from the World Trade Center
 * (the mall it opens into is Brookfield Place). Used as the patient-zero pin
 * when the outbreak starts in Manhattan.
 */
export const ABELS_DEPARTMENT_STORE: [number, number] = [-74.0113, 40.7104];
