/**
 * A place as the map stamps it: decimal degrees with a hemisphere letter, so
 * a coordinate reads the same whether it is pasted into a report or a map pin.
 */
export function formatCoord(lon: number, lat: number): string {
  const latPart = Math.abs(lat).toFixed(4) + (lat >= 0 ? "N" : "S");
  const lonPart = Math.abs(lon).toFixed(4) + (lon >= 0 ? "E" : "W");
  return latPart + " " + lonPart;
}
