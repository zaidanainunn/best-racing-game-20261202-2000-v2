// Staged screenshot states: each shot is a real state of the game, frozen —
// no simulation runs in shot mode, so the render is identical on every run.
// The 4 shots tell one championship story: menu between races (round 2) ->
// countdown on STORM QUAY -> drift + scrape in the pack -> championship won.
import { TRACKS, PLAYER_CARS, RIVALS, SEG_LEN, VIEW } from './config.js';
import { createRace } from './cars.js';
import { createParticles, puffSmoke, sparkBurst, confettiBurst } from './particles.js';

function baseG(race, seed) {
  return {
    mode: 'race',
    race,
    track: race.track,
    trackIdx: 0,
    carIdx: 0,
    champTable: [],
    champPts: 0,
    champTotal: 0,
    champPos: 8,
    raceNum: 1,
    time: 0,
    particles: createParticles(seed),
    countNum: 3,
    hits: [],
  };
}

function champAfterRace1() {
  return [
    { name: 'YOU', pts: 10 },
    { name: 'NIX', pts: 8 },
    { name: 'RUE', pts: 6 },
    { name: 'MIRA', pts: 5 },
    { name: 'VEX', pts: 4 },
    { name: 'ORIN', pts: 3 },
    { name: 'SOL', pts: 2 },
    { name: 'KAI', pts: 1 },
  ];
}

export function stageShot(name, seed = 7) {
  if (name === 'menu') {
    const race = createRace(TRACKS[1], PLAYER_CARS[0], RIVALS, seed);
    const G = baseG(race, seed);
    G.mode = 'menu';
    G.trackIdx = 1;
    G.carIdx = 0;
    G.track = { def: TRACKS[1] };
    G.champTable = champAfterRace1();
    G.champPts = 10;
    G.champTotal = 10;
    G.champPos = 1;
    G.raceNum = 2;
    G.time = 3.0;
    return G;
  }

  if (name === 'countdown') {
    const race = createRace(TRACKS[1], PLAYER_CARS[0], RIVALS, seed);
    const G = baseG(race, seed);
    G.mode = 'countdown';
    G.trackIdx = 1;
    G.raceNum = 2;
    G.countNum = 2;
    G.time = 1.0;
    // reverse grid: player P8, 7 rivals ahead in two columns, spaced so the
    // pack reads mid-screen (near segments project too wide to show cars)
    race.rivals.forEach((rv, i) => {
      rv.z = 2200 - Math.floor(i / 2) * 400;
      rv.x = i % 2 === 0 ? -0.5 : 0.5;
      rv.speed = 0;
    });
    race.player.z = 0;
    race.player.x = 0;
    return G;
  }

  if (name === 'race') {
    const race = createRace(TRACKS[1], PLAYER_CARS[0], RIVALS, seed);
    const G = baseG(race, seed);
    G.mode = 'race';
    G.trackIdx = 1;
    G.raceNum = 2;
    G.champPts = 10;
    G.champTotal = 10;
    G.champPos = 1;
    G.time = 31.6;
    const p = race.player;
    const chicane = race.track.segments.findIndex((s) => s.sector === 'RAIN CHICANE' && s.curve === 3);
    p.z = chicane * SEG_LEN + 100;
    // mid-right, not at the barrier: when the player sits at the far edge the
    // camera follows and every rival on the far side falls off-frame
    p.x = 0.55;
    p.speed = 7000; // 187 km/h
    p.drifting = true;
    p.scraping = true;
    p.scrapeTime = 0.8;
    p.driftScore = 640;
    p.draftTime = 3.2;
    p.nitro = 0.62;
    p.nitroTime = 1.4;
    p.lap = 2;
    p.lapStart = 19.2;
    p.best = 15.216;
    p.topSpeed = 9400;
    p.overtakes = 5;
    p.lastPos = 3;
    race.time = 31.6;
    // pack: rivals clustered around the player's lane at 900-2400 units —
    // close enough to read as cars, far enough that the road has narrowed
    // into the frame (near segments project too wide to show cars)
    const ahead = [
      ['NIX', 2000, -0.1, 10800],
      ['RUE', 1400, 0.5, 10600],
      ['MIRA', -500, -0.4, 10400],
      ['VEX', -800, 0.3, 10200],
      ['ORIN', -1600, -0.3, 10000],
      ['SOL', -2400, 0.4, 9900],
      ['KAI', -3200, -0.45, 9800],
    ];
    race.rivals.forEach((rv, i) => {
      const [nm, dz, x, sp] = ahead[i];
      rv.name = nm;
      rv.z = p.z + dz;
      rv.x = x;
      rv.speed = sp;
      rv.lap = 2;
    });
    // frozen smoke + sparks at the player car (bottom centre of the frame)
    const px = VIEW.w / 2 + p.x * 90;
    const py = VIEW.h - 90;
    for (let i = 0; i < 8; i += 1) puffSmoke(G.particles, px - 60 + i * 14, py - i * 6, true);
    sparkBurst(G.particles, px + 130, py - 30);
    sparkBurst(G.particles, px + 130, py - 55);
    return G;
  }

  if (name === 'finish') {
    const race = createRace(TRACKS[1], PLAYER_CARS[0], RIVALS, seed);
    const G = baseG(race, seed);
    G.mode = 'finish';
    G.trackIdx = 1;
    G.raceNum = 2;
    G.champPts = 10;
    G.champTotal = 20;
    G.champPos = 1;
    G.time = 52.31;
    const p = race.player;
    p.lapTimes = [17.104, 16.042, 19.164];
    p.best = 16.042;
    p.finishTime = 52.31;
    p.finished = true;
    // lap 4 (not 3): totalOf counts (lap-1)*len + z, so a finished player
    // keeps the full 3 laps in its total
    p.lap = 4;
    p.z = 500;
    p.overtakes = 7;
    p.topSpeed = 9300;
    p.draftTime = 6.8;
    p.nitroTime = 4.9;
    p.driftScore = 1520;
    p.lastPos = 1;
    race.time = 52.31;
    race.over = true;
    const gaps = [0.7, 1.4, 2.1, 2.8, 3.6, 4.4, 5.1];
    const len = race.track.length;
    race.rivals.forEach((rv, i) => {
      rv.finished = true;
      rv.finishTime = 52.31 + gaps[i];
      // finished behind: total = 3 laps minus the gap distance, so the
      // standings put the player P1 with realistic gaps
      rv.lap = 3;
      rv.z = len - gaps[i] * 10000;
      rv.speed = 10000;
    });
    confettiBurst(G.particles, VIEW.w, 140);
    // a frozen shot never runs updateFx, so the burst's pieces (spawned
    // above the screen) would never fall into view — scatter them in-frame
    // with the particles' own seeded RNG (deterministic across runs)
    for (const c of G.particles.confetti) {
      c.y = G.particles.rand() * 320;
      c.x = G.particles.rand() * VIEW.w;
    }
    return G;
  }

  throw new Error(`unknown shot: ${name}`);
}
