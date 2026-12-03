// Game loop + states: menu -> countdown -> race -> finish -> next race/menu.
// Shot mode (?shot=menu|countdown|race|finish) renders one frozen staged state
// and signals SHOT_READY; nothing simulates in shot mode, so screenshots are
// byte-identical across runs. Autopilot drives until the first keypress (B
// re-enables it), so the race is demonstrably playable on its own.
import { VIEW, DT, TRACKS, PLAYER_CARS, RIVALS } from './config.js';
import { createRace, stepRace, botInput, playerPosition, championshipPoints } from './cars.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, updateRain, updateFx, puffSmoke, sparkBurst, confettiBurst } from './particles.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
input.attach(canvas);
const audio = createAudio();

function zeroTable() {
  return ['YOU', 'NIX', 'RUE', 'MIRA', 'VEX', 'ORIN', 'SOL', 'KAI'].map((name) => ({ name, pts: 0 }));
}

function newGame() {
  return {
    mode: 'menu',
    race: null,
    track: { def: TRACKS[0] },
    trackIdx: 0,
    carIdx: 0,
    champTable: zeroTable(),
    champPts: 0,
    champTotal: 0,
    champPos: 8,
    raceNum: 1,
    time: 0,
    particles: createParticles(7),
    countNum: 3,
    hits: [],
    autopilot: true,
    countT: 0,
    lastPos: 8,
    nitroWas: false,
  };
}

let G = newGame();

function startRace() {
  const trackDef = TRACKS[G.trackIdx];
  const carDef = PLAYER_CARS[G.carIdx];
  G.race = createRace(trackDef, carDef, RIVALS, 7 + G.raceNum);
  G.track = G.race.track;
  G.mode = 'countdown';
  G.countT = 0;
  G.countNum = 3;
  G.lastPos = 8;
  audio.unlock();
  audio.beep(false);
}

function finishRace() {
  const p = G.race.player;
  const pos = playerPosition(G.race);
  const pts = championshipPoints(pos);
  G.champPts = pts;
  G.champTotal += pts;
  const row = G.champTable.find((r) => r.name === 'YOU');
  if (row) row.pts = G.champTotal;
  // rivals take their points by finish order
  const order = ['NIX', 'RUE', 'MIRA', 'VEX', 'ORIN', 'SOL', 'KAI'];
  const taken = new Set([pos]);
  let ri = 0;
  for (let place = 1; place <= 8; place += 1) {
    if (taken.has(place)) continue;
    const name = order[ri];
    ri += 1;
    const rrow = G.champTable.find((r) => r.name === name);
    if (rrow) rrow.pts += championshipPoints(place);
  }
  G.champTable.sort((a, b) => b.pts - a.pts);
  G.champPos = G.champTable.findIndex((r) => r.name === 'YOU') + 1;
  G.mode = 'finish';
  audio.fanfare();
  confettiBurst(G.particles, VIEW.w, 160);
}

function hitAt(click) {
  if (!click || !G.hits) return null;
  return G.hits.find((h) => click.x >= h.x && click.x <= h.x + h.w && click.y >= h.y && click.y <= h.y + h.h) || null;
}

function step(dt) {
  const inp = input.read();
  G.time += dt;
  if (G.mode === 'menu') {
    const hit = hitAt(inp.click);
    if (hit) {
      audio.unlock();
      if (hit.action.startsWith('track:')) G.trackIdx = Number(hit.action.slice(6));
      else if (hit.action.startsWith('car:')) G.carIdx = Number(hit.action.slice(4));
      else if (hit.action === 'start') startRace();
      G.track = { def: TRACKS[G.trackIdx] };
    }
    if (inp.enter) startRace();
    if (inp.left || inp.right) {
      G.carIdx = (G.carIdx + (inp.right ? 1 : 2)) % PLAYER_CARS.length;
    }
    updateRain(G.particles, dt, VIEW.w, VIEW.h);
    return;
  }
  if (G.mode === 'countdown') {
    G.countT += dt;
    const n = 3 - Math.floor(G.countT);
    if (n !== G.countNum && n >= 0) {
      G.countNum = n;
      audio.beep(n === 0);
    }
    if (G.countT >= 3) {
      G.mode = 'race';
      G.autopilot = true;
      audio.beep(true);
    }
    updateRain(G.particles, dt, VIEW.w, VIEW.h);
    return;
  }
  if (G.mode === 'race') {
    const race = G.race;
    const p = race.player;
    const driving = inp.left || inp.right || inp.up || inp.down || inp.nitro;
    if (driving) G.autopilot = false;
    if (inp.click) G.autopilot = !G.autopilot;
    const drive = G.autopilot ? botInput(race) : inp;
    if (drive.nitro && !G.nitroWas) audio.nitro();
    G.nitroWas = drive.nitro;
    const before = playerPosition(race);
    stepRace(race, drive, dt);
    const after = playerPosition(race);
    if (after < before) audio.overtake();
    if (p.drifting) puffSmoke(G.particles, VIEW.w / 2 + p.x * 90 - 40, VIEW.h - 90, true);
    if (p.scraping) sparkBurst(G.particles, VIEW.w / 2 + p.x * 90 + 130, VIEW.h - 80);
    updateRain(G.particles, dt, VIEW.w, VIEW.h);
    updateFx(G.particles, dt, VIEW.h);
    if (race.over) finishRace();
    return;
  }
  if (G.mode === 'finish') {
    updateFx(G.particles, dt, VIEW.h);
    updateRain(G.particles, dt, VIEW.w, VIEW.h);
    if (inp.enter) {
      if (G.raceNum === 1) {
        G.raceNum = 2;
        G.trackIdx = 1;
        startRace();
      } else {
        G = newGame();
      }
    }
    if (inp.keys.has('m') || inp.keys.has('M')) G = newGame();
  }
}

// --- shot mode: frozen staged state, SHOT_READY after the first render ---
const shotName = params.get('shot');
if (shotName) {
  try {
    G = stageShot(shotName, Number(params.get('seed') || 7));
    let ready = false;
    const loop = () => {
      render(ctx, G);
      if (!ready) {
        ready = true;
        document.title = 'SHOT_READY';
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (err) {
    document.title = `__gameError: ${err.message}`;
  }
} else {
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    const frameDt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += frameDt;
    while (acc >= DT) {
      step(DT);
      acc -= DT;
    }
    render(ctx, G);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
