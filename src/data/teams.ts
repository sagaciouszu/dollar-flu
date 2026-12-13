/** The SHD desks the player hears from. Names are ours, roles are structural. */
export interface TeamDef {
  id: "oracle" | "medic" | "warden" | "courier";
  callsign: string;
  role: string;
}

export const TEAMS: TeamDef[] = [
  { id: "oracle", callsign: "ORACLE", role: "Signal intelligence" },
  { id: "medic", callsign: "MEDIC", role: "Hospital liaison" },
  { id: "warden", callsign: "WARDEN", role: "Civil authority" },
  { id: "courier", callsign: "COURIER", role: "Logistics and cash" },
];
