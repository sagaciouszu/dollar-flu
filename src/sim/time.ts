export const HOURS_PER_DAY = 24;

export const clampHour = (hour: number): number =>
  Math.max(0, Math.min(HOURS_PER_DAY - 1, Math.round(hour)));

function hashId(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function defaultHour(id: string): number {
  return hashId(id) % HOURS_PER_DAY;
}

export function hourOf(entry: { id: string; hour?: number }): number {
  return entry.hour === undefined ? defaultHour(entry.id) : clampHour(entry.hour);
}
