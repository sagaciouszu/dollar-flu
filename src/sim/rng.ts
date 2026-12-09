/**
 * Counter-based RNG: every draw is a pure hash of its key, so two runs with the
 * same seed see identical uniforms regardless of how many draws each consumes.
 */
export function draw(seed: number, key: string, day: number, slot: number): number {
  let h = 0x811c9dc5; // FNV-1a offset basis
  for (let index = 0; index < key.length; index++) {
    h ^= key.charCodeAt(index);
    h = Math.imul(h, 0x01000193);
  }

  let x = (h ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
  x = (x + Math.imul(day | 0, 0x85ebca6b)) >>> 0;
  x = (x + Math.imul(slot | 0, 0xc2b2ae35)) >>> 0;

  // splitmix32 finalizer
  x ^= x >>> 16;
  x = Math.imul(x, 0x21f0aaad) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x735a2d97) >>> 0;
  x ^= x >>> 15;

  return (x >>> 0) / 4294967296;
}
