// Track builder: turns a track definition ([segments, curve, sector] sections)
// into a flat segment list the renderer walks. Decor is placed by seeded RNG
// so the same seed builds the same harbor every run.
import { SEG_LEN, RUMBLE } from './config.js';
import { rng, range, pick } from './random.js';

const CONTAINER_COLORS = ['#ff2e88', '#e0643f', '#ffd166', '#22d3ee', '#7ef0c1', '#c084fc'];
const BILLBOARDS = ['SENJA HARBOR GP', 'NITRO+', 'PIER 9', 'MAGENTA LINE', 'STORM QUAY', 'LIGHTHOUSE'];

export function buildTrack(def, seed) {
  const rand = rng(seed);
  const segments = [];
  let total = 0;
  for (const [count, curve, sector] of def.sections) {
    for (let i = 0; i < count; i += 1) {
      segments.push({
        index: total,
        curve,
        sector,
        // Decor slots: what stands beside this segment (left/right), or null.
        decorL: null,
        decorR: null,
        // Wet reflection streaks: fixed x positions on the road, alpha 0..1.
        streaks: [],
      });
      total += 1;
    }
  }
  // Decor: containers, lamps, cranes, billboards, stacked along the track.
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    const r = rand();
    if (i % 14 === 0) s.decorL = { kind: 'lamp', h: 1 };
    else if (i % 14 === 7) s.decorR = { kind: 'lamp', h: 1 };
    if (r < 0.1) {
      s.decorL = { kind: 'container', color: pick(rand, CONTAINER_COLORS), h: range(rand, 0.7, 1.4) };
    } else if (r < 0.16) {
      s.decorR = { kind: 'container', color: pick(rand, CONTAINER_COLORS), h: range(rand, 0.7, 1.4) };
    }
    if (i % 47 === 20) s.decorR = { kind: 'crane', h: 3.2 };
    if (i % 53 === 31) s.decorL = { kind: 'billboard', text: pick(rand, BILLBOARDS), h: 1.6 };
    if (i % 9 === 4) s.decorL = s.decorL ?? { kind: 'barrier', h: 0.5 };
    // Reflection streaks: 1-2 per segment, fixed positions, magenta-dominant.
    const n = rand() < 0.55 ? 1 : 2;
    for (let k = 0; k < n; k += 1) {
      s.streaks.push({ x: range(rand, -0.8, 0.8), a: range(rand, 0.05, 0.16) });
    }
  }
  return { def, segments, length: segments.length * SEG_LEN };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const i = Math.floor(z / SEG_LEN) % n;
  return track.segments[(i + n) % n];
}

// Sum of curves over the next `count` segments: the bot brakes on this.
export function curveAhead(track, z, count) {
  let sum = 0;
  const n = track.segments.length;
  const start = Math.floor(z / SEG_LEN);
  for (let i = 0; i < count; i += 1) sum += track.segments[(start + i) % n].curve;
  return sum / count;
}

export function sectorAt(track, z) {
  return segmentAt(track, z).sector;
}

export { RUMBLE };
