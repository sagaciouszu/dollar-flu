/**
 * Compact display for counts in prose and stats: truncated, never overstated
 * ("3.4M", not "3.5M"). One implementation for the simulation's event text and
 * the terminal's tables - the sim cannot import the lib, so the sim owns it and
 * the lib re-exports it.
 */
export const compact = (n: number): string => {
  if (n >= 1e9) return `${Math.floor((n / 1e9) * 10) / 10}B`;
  if (n >= 1e6) return `${Math.floor((n / 1e6) * 10) / 10}M`;
  if (n >= 1e3) return `${Math.floor((n / 1e3) * 10) / 10}K`;
  return `${Math.round(n)}`;
};
