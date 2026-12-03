// Race simulation: pure logic, no DOM — node can import this for headless tests.
// Player physics, rival AI, draft/nitro/drift/scrape, laps, championship points.
import { LAPS, POINTS, SEG_LEN, DT } from './config.js';
import { clamp, rng } from './random.js';
import { buildTrack, curveAhead } from './track.js';

const BASE_MAX = 12000;
const CENTRIFUGAL = 0.32;

export function createRace(trackDef, carDef, rivalDefs, seed) {
  const rand = rng(seed);
  const track = buildTrack(trackDef, seed + 11);
  const player = {
    name: 'YOU', color: carDef.color, car: carDef,
    z: 0, x: 0, speed: 0, nitro: 1, drifting: false, scraping: false,
    scrapeTime: 0, driftScore: 0, lap: 1, lapStart: 0, lapTimes: [],
    best: 0, finished: false, finishTime: 0, overtakes: 0, topSpeed: 0,
    draftTime: 0, nitroTime: 0, lastPos: 8,
  };
  const rivals = rivalDefs.map((def, i) => ({
    name: def.name, color: def.color, def,
    z: (i + 1) * 600, x: (i % 2 === 0 ? -0.45 : 0.45),
    speed: 0, lap: 1, finished: false, finishTime: 0,
    phase: rand() * Math.PI * 2, lane: (i % 2 === 0 ? -0.45 : 0.45),
  }));
  return {
    track, player, rivals, time: 0, state: 'countdown', countT: 0,
    race: 1, points: [], over: false,
  };
}

export function totalOf(r, trackLen) {
  return (r.lap - 1) * trackLen + r.z;
}

// Sorted standings: [{name, color, total, gapSeconds, isPlayer}].
export function standings(race) {
  const len = race.track.length;
  const all = [race.player, ...race.rivals].map((r) => ({
    name: r.name, color: r.color, total: totalOf(r, len),
    speed: r.speed, isPlayer: r === race.player,
  }));
  all.sort((a, b) => b.total - a.total);
  const lead = all[0].total;
  // gaps share the LEADER's speed as divisor: per-car speeds make a faster
  // car behind show a smaller gap than the car ahead of it (non-monotonic)
  const leadSpeed = Math.max(1, all[0].speed || 8000);
  for (const e of all) e.gap = e === all[0] ? 0 : (lead - e.total) / leadSpeed;
  return all;
}

export function playerPosition(race) {
  return standings(race).findIndex((e) => e.isPlayer) + 1;
}

export function championshipPoints(pos) {
  return POINTS[pos - 1] ?? 0;
}

// Deterministic bot: racing line into corners, brake early, nitro on straights.
export function botInput(race) {
  const p = race.player;
  const ahead = curveAhead(race.track, p.z, 18);
  const aheadFar = curveAhead(race.track, p.z, 40);
  const speedPct = p.speed / (BASE_MAX * p.car.top);
  const cornerTarget = 1 - Math.min(0.55, Math.abs(ahead) * 0.09);
  const input = { left: false, right: false, up: true, down: false, nitro: false };
  const targetX = clamp(-ahead * 0.14, -0.7, 0.7);
  if (p.x < targetX - 0.05) input.right = true;
  else if (p.x > targetX + 0.05) input.left = true;
  if (Math.abs(ahead) > 2.0 && speedPct > cornerTarget) input.down = true;
  if (Math.abs(aheadFar) < 0.8 && p.nitro > 0.5 && speedPct > 0.6) input.nitro = true;
  return input;
}

export function stepRace(race, input, dt = DT) {
  const p = race.player;
  const track = race.track;
  const len = track.length;
  race.time += dt;
  const maxSpeed = BASE_MAX * p.car.top;
  const speedPct = p.speed / maxSpeed;

  // --- player ---
  const accel = (maxSpeed / 4.5) * p.car.accel;
  const braking = maxSpeed / 1.1;
  const offRoadDecel = maxSpeed / 1.6;
  if (input.up) p.speed += accel * dt;
  else p.speed -= (maxSpeed / 6) * dt;
  if (input.down) p.speed -= braking * dt;
  const wantNitro = input.nitro && p.nitro > 0.02 && speedPct > 0.4;
  const cap = wantNitro ? maxSpeed * 1.18 : maxSpeed;
  if (wantNitro) { p.nitro = Math.max(0, p.nitro - 0.45 * dt); p.nitroTime += dt; }
  else p.nitro = Math.min(1, p.nitro + 0.06 * dt);
  p.speed = clamp(p.speed, 0, cap);
  if (p.speed > p.topSpeed) p.topSpeed = p.speed;

  // Steering + centrifugal push on curves; grip softens both.
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const dx = dt * 2.3 * speedPct;
  p.x += dx * steer * p.car.grip;
  const seg = track.segments[Math.floor(p.z / SEG_LEN) % track.segments.length];
  p.x -= dx * speedPct * seg.curve * (CENTRIFUGAL / p.car.grip);

  // Drift: hard steer into a corner at speed — style points + smoke.
  const cornering = Math.abs(seg.curve) > 1.5 && speedPct > 0.72 && steer !== 0;
  p.drifting = cornering;
  if (cornering) {
    p.x += dx * steer * 0.35;
    p.driftScore += 90 * dt;
  }

  // Off-road / barrier scrape: slow + sparks + timer on the HUD.
  p.scraping = Math.abs(p.x) > 1.02;
  if (p.scraping) {
    p.scrapeTime += dt;
    p.speed -= offRoadDecel * dt * 0.5;
    p.x = clamp(p.x, -1.55, 1.55);
  }

  // Draft: a rival close ahead in the same lane — speed + nitro regen.
  let drafting = false;
  for (const rv of race.rivals) {
    const dz = rv.z - p.z;
    if (dz > 0 && dz < 1400 && Math.abs(rv.x - p.x) < 0.55) drafting = true;
  }
  if (drafting) {
    p.speed = Math.min(cap * 1.04, p.speed + (maxSpeed * 0.05) * dt);
    p.nitro = Math.min(1, p.nitro + 0.3 * dt);
    p.draftTime += dt;
  }

  p.z += p.speed * dt;
  while (p.z >= len) {
    p.z -= len;
    const lapTime = race.time - p.lapStart;
    p.lapTimes.push(lapTime);
    if (!p.best || lapTime < p.best) p.best = lapTime;
    p.lap += 1;
    p.lapStart = race.time;
    if (p.lap > LAPS) {
      p.finished = true;
      p.finishTime = race.time;
      // lap stays 4: totalOf counts (lap-1)*len + z, so a finished player
      // keeps the full 3 laps in its total (resetting to 3 would lose a lap).
      race.over = true;
    }
  }

  // --- rivals: own pace + corner braking + rubber band that keeps the field close ---
  const pTotal = totalOf(p, len);
  for (const rv of race.rivals) {
    if (rv.finished) continue; // frozen at the flag — total stops growing
    const rMax = BASE_MAX * rv.def.top;
    const wobble = 0.965 + 0.035 * Math.sin(race.time * 0.5 + rv.phase);
    // rivals brake for corners too — otherwise they cruise flat-out and the
    // player can never catch them.
    const rvAhead = curveAhead(track, rv.z, 18);
    const cornerFactor = 1 - Math.min(0.5, Math.abs(rvAhead) * 0.085);
    let target = rMax * wobble * cornerFactor;
    const gap = pTotal - totalOf(rv, len);
    if (gap > 6000) target *= 1.03;
    else if (gap < -6000) target *= 0.965;
    const rate = target > rv.speed ? (rMax / 4) * rv.def.accel : rMax / 1.1;
    rv.speed += clamp(target - rv.speed, -rate * dt, rate * dt);
    rv.speed = clamp(rv.speed, 0, rMax * 1.05);
    rv.lane += Math.sin(race.time * 0.23 + rv.phase) * 0.004;
    rv.x = clamp(rv.lane, -0.8, 0.8);
    rv.z += rv.speed * dt;
    while (rv.z >= len) {
      rv.z -= len;
      rv.lap += 1;
      if (rv.lap > LAPS && !rv.finished) { rv.finished = true; rv.finishTime = race.time; }
    }
  }

  // Overtakes: position improved vs last check.
  const pos = playerPosition(race);
  if (pos < p.lastPos) p.overtakes += p.lastPos - pos;
  p.lastPos = pos;
  return race;
}

export function gradeFor(style, best) {
  if (style >= 1200 && best > 0 && best < 17) return 'S';
  if (style >= 700) return 'A';
  if (style >= 300) return 'B';
  return 'C';
}
