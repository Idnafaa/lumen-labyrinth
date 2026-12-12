// Deterministic dice.
//
// Maze generation draws all of its randomness from one seeded stream
// (mulberry32), which is what lets ?seed=N regrow the exact same labyrinth
// and keeps the staged screenshot scenes identical on every load.

export function seededRng(seed) {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An unrepeatable seed from Math.random, for ordinary play. */
export function freshSeed() {
  return Math.floor(Math.random() * 4294967296);
}
