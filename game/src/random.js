// Seeded RNG (mulberry32) + small helpers. Every random draw in the game comes
// from an instance of this, so a fixed seed replays the same race byte for byte.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

export function range(rand, lo, hi) {
  return lo + rand() * (hi - lo);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smooth pseudo-noise in [0,1): slow variation, no sharp bands — used for the
// wet road shade so long straights never read as horizontal stripes.
export function smoothNoise(x) {
  return (
    0.5 +
    0.28 * Math.sin(x * 0.021) +
    0.14 * Math.sin(x * 0.047 + 1.7) +
    0.08 * Math.sin(x * 0.113 + 4.1)
  );
}

export function fmtTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function fmtGap(sec) {
  if (sec <= 0) return '';
  return `+${sec.toFixed(1)}`;
}
