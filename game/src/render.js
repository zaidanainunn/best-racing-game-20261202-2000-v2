// Pseudo-3D renderer + HUD + menu + countdown + finish screens.
// Two passes: project near-to-far (world x accumulates with curves), then draw
// far-to-near (painter's order — far sprites first, player car last).
// NO alternating road bands: road shade varies slowly (smoothNoise) and wet
// magenta streaks break the surface, so long straights never stripe.
import { VIEW, SEG_LEN, DRAW, CAM_H, CAM_DEPTH, ROAD, LAPS, PLAYER_CARS, TRACKS } from './config.js';
import { clamp, smoothNoise, fmtTime, fmtGap } from './random.js';
import { standings, playerPosition, gradeFor } from './cars.js';
import { drawRain, drawFx } from './particles.js';

const W = VIEW.w;
const H = VIEW.h;
const ROAD_W = 2200;

function project(p, camX, camY, camZ) {
  p.camera.x = p.world.x - camX;
  p.camera.y = p.world.y - camY;
  p.camera.z = p.world.z - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(0.001, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * (W / 2));
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * (H / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_W * (W / 2));
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 800, glow = null) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 12; }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.shadowBlur = 0;
}

function panel(ctx, x, y, w, h, fill = 'rgba(12,8,28,0.72)', border = 'rgba(255,46,136,0.55)') {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// --- car sprite: rear view, vector shapes, per-car colour + spoiler ---
function drawCar(ctx, x, y, w, color, opts = {}) {
  const h = w * 0.52;
  const bodyTop = y - h;
  ctx.save();
  if (opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = 18; }
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(x - w * 0.46, y - h * 0.34, w * 0.14, h * 0.34);
  ctx.fillRect(x + w * 0.32, y - h * 0.34, w * 0.14, h * 0.34);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y);
  ctx.lineTo(x - w * 0.46, y - h * 0.62);
  ctx.lineTo(x - w * 0.34, y - h * 0.86);
  ctx.lineTo(x + w * 0.34, y - h * 0.86);
  ctx.lineTo(x + w * 0.46, y - h * 0.62);
  ctx.lineTo(x + w * 0.42, y);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#14101f';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - h * 0.6);
  ctx.lineTo(x - w * 0.24, y - h * 0.84);
  ctx.lineTo(x + w * 0.24, y - h * 0.84);
  ctx.lineTo(x + w * 0.3, y - h * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(x - w * 0.5, y - h * 0.98, w, h * 0.09);
  ctx.fillStyle = '#ff2e88';
  ctx.fillRect(x - w * 0.4, y - h * 0.16, w * 0.8, h * 0.08);
  if (opts.number) text(ctx, opts.number, x, y - h * 0.28, Math.max(10, w * 0.16), '#ffffff', 'center', 900);
  ctx.restore();
}

function drawDecor(ctx, x, yBase, r1, kind, color, hgt, label) {
  // sizes from the road half-width in pixels (r1) using WORLD proportions:
  // screen w = r1 * worldW / ROAD_W, screen h = r1 * worldH / ROAD_W * (H/W).
  // (r1 * a bare factor made near decor enormous — a container is 500 units
  // wide on a 2200-unit road, not half the road.)
  const cx = x;
  if (kind === 'container') {
    const w = Math.max(2, r1 * 0.23 * hgt);
    const h = Math.max(2, r1 * 0.10 * hgt);
    ctx.fillStyle = color;
    ctx.fillRect(cx - w / 2, yBase - h, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 1; i < 5; i += 1) ctx.fillRect(cx - w / 2 + (w / 5) * i, yBase - h, 2, h);
  } else if (kind === 'lamp') {
    const h = Math.max(2, r1 * 0.23 * hgt);
    ctx.strokeStyle = '#3a3450';
    ctx.lineWidth = Math.max(1, r1 * 0.008);
    ctx.beginPath();
    ctx.moveTo(cx, yBase);
    ctx.lineTo(cx, yBase - h);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx, yBase - h, Math.max(2, r1 * 0.02), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'crane') {
    const w = Math.max(2, r1 * 0.82 * hgt);
    const h = Math.max(2, r1 * 0.77 * hgt);
    ctx.strokeStyle = '#241f38';
    ctx.lineWidth = Math.max(2, r1 * 0.015);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, yBase);
    ctx.lineTo(cx - w * 0.3, yBase - h);
    ctx.lineTo(cx + w * 0.7, yBase - h);
    ctx.moveTo(cx - w * 0.3, yBase - h);
    ctx.lineTo(cx - w * 0.05, yBase);
    ctx.stroke();
    ctx.fillStyle = '#ff2e88';
    ctx.fillRect(cx + w * 0.45, yBase - h, Math.max(3, r1 * 0.02), Math.max(3, r1 * 0.02));
  } else if (kind === 'billboard') {
    const w = Math.max(2, r1 * 0.41 * hgt);
    const h = Math.max(2, r1 * 0.13 * hgt);
    ctx.fillStyle = '#1b1530';
    ctx.fillRect(cx - w, yBase - h * 1.7, w * 2, h);
    ctx.strokeStyle = '#ff2e88';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - w, yBase - h * 1.7, w * 2, h);
    if (label && w > 40) text(ctx, label, cx, yBase - h * 1.05, Math.max(8, w * 0.14), '#ff2e88', 'center', 900);
  } else if (kind === 'barrier') {
    const w = Math.max(2, r1 * 0.18 * hgt);
    const h = Math.max(2, r1 * 0.03 * hgt);
    ctx.fillStyle = '#ff2e88';
    ctx.fillRect(cx - w / 2, yBase - h, w, h);
  }
}

// --- sky: dusk gradient + magenta glow + lighthouse beam + skyline ---
function drawSky(ctx, G) {
  const t = G.track.def;
  const g = ctx.createLinearGradient(0, 0, 0, H / 2);
  g.addColorStop(0, t.sky[0]);
  g.addColorStop(0.55, t.sky[1]);
  g.addColorStop(1, t.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H / 2 + 2);
  const glow = ctx.createRadialGradient(W * 0.68, H * 0.42, 10, W * 0.68, H * 0.42, 260);
  glow.addColorStop(0, 'rgba(255,46,136,0.55)');
  glow.addColorStop(0.5, 'rgba(224,100,63,0.22)');
  glow.addColorStop(1, 'rgba(224,100,63,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H / 2 + 2);
  const bx = W * 0.12;
  const beamA = 0.5 + 0.5 * Math.sin(G.time * 0.4);
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.1 * beamA;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(bx, H * 0.5);
  ctx.lineTo(bx + 420, H * 0.5 - 120 - beamA * 40);
  ctx.lineTo(bx + 420, H * 0.5 - 60 - beamA * 40);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#1b1430';
  const base = H / 2;
  for (let i = 0; i < 9; i += 1) {
    const x = 60 + i * 140 + ((i * 37) % 50);
    const hgt = 26 + ((i * 53) % 42);
    ctx.fillRect(x, base - hgt, 18, hgt);
    if (i % 3 === 0) ctx.fillRect(x - 30, base - hgt - 8, 90, 6);
  }
  ctx.fillStyle = '#ff2e88';
  ctx.fillRect(bx - 8, base - 64, 16, 64);
  ctx.beginPath();
  ctx.arc(bx, base - 70, 7, 0, Math.PI * 2);
  ctx.fill();
}

// --- road: pass 1 projects near-to-far, pass 2 draws far-to-near ---
function renderRoad(ctx, G) {
  const race = G.race;
  const track = race.track;
  const segs = track.segments;
  const n = segs.length;
  const playerZ = race.player.z;
  const baseIdx = Math.floor(playerZ / SEG_LEN) % n;
  const basePct = (playerZ % SEG_LEN) / SEG_LEN;
  const camY = CAM_H;
  const camZ = playerZ;
  const camX = race.player.x * ROAD_W;

  const sprites = new Map();
  for (const rv of race.rivals) {
    const si = Math.floor(rv.z / SEG_LEN) % n;
    if (!sprites.has(si)) sprites.set(si, []);
    sprites.get(si).push(rv);
  }

  // pass 1: project near -> far, accumulating world x with curves
  const projected = [];
  let x = 0;
  let dx = -(segs[baseIdx].curve * basePct);
  for (let d = 0; d < DRAW; d += 1) {
    const idx = (baseIdx + d) % n;
    const seg = segs[idx];
    const looped = idx < baseIdx;
    const zOff = looped ? track.length : 0;
    const p1 = { world: { x, y: 0, z: idx * SEG_LEN - zOff }, camera: {}, screen: {} };
    const p2 = { world: { x: x + dx, y: 0, z: (idx + 1) * SEG_LEN - zOff }, camera: {}, screen: {} };
    if (d === 0) p1.world.z = playerZ;
    project(p1, camX, camY, camZ);
    project(p2, camX, camY, camZ);
    projected.push({ seg, p1, p2, d });
    x += dx;
    dx += seg.curve;
  }

  // pass 2: draw far -> near
  for (let i = projected.length - 1; i >= 0; i -= 1) {
    const { seg, p1, p2, d } = projected[i];
    if (p1.camera.z <= CAM_DEPTH || p2.screen.y >= p1.screen.y) continue;
    const r1 = p1.screen.w;
    const r2 = p2.screen.w;
    const cx1 = p1.screen.x;
    const cx2 = p2.screen.x;
    poly(ctx, 0, p2.screen.y, W, p2.screen.y, W, p1.screen.y, 0, p1.screen.y, ROAD.ground);
    const shadeF = 0.9 + 0.1 * smoothNoise(seg.index * 0.35);
    const roadCol = shade(ROAD.asphalt, shadeF);
    const rum = seg.index % 6 < 3 ? ROAD.rumbleA : ROAD.rumbleB;
    poly(ctx, cx1 - r1 * 1.14, p1.screen.y, cx1 + r1 * 1.14, p1.screen.y, cx2 + r2 * 1.14, p2.screen.y, cx2 - r2 * 1.14, p2.screen.y, rum);
    poly(ctx, cx1 - r1, p1.screen.y, cx1 + r1, p1.screen.y, cx2 + r2, p2.screen.y, cx2 - r2, p2.screen.y, roadCol);
    // wet magenta streaks: 3 FIXED lanes down the road (not random per
    // segment — random x per segment reads as confetti, fixed lanes read as
    // wet reflection). Alpha varies slowly with distance.
    for (let li = 0; li < 3; li += 1) {
      const laneX = [-0.55, 0.05, 0.6][li];
      const a = 0.05 + 0.07 * smoothNoise(seg.index * 0.2 + li * 13.7);
      const sx1 = cx1 + laneX * r1;
      const sx2 = cx2 + laneX * r2;
      ctx.strokeStyle = `rgba(255,46,136,${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1, r1 * 0.015);
      ctx.beginPath();
      ctx.moveTo(sx1, p1.screen.y);
      ctx.lineTo(sx2, p2.screen.y);
      ctx.stroke();
    }
    if (seg.index % 6 < 3) {
      poly(ctx, cx1 - r1 * 0.02, p1.screen.y, cx1 + r1 * 0.02, p1.screen.y, cx2 + r2 * 0.02, p2.screen.y, cx2 - r2 * 0.02, p2.screen.y, ROAD.lane);
    }
    const fogA = Math.pow(d / DRAW, 2) * 0.5;
    if (fogA > 0.01) {
      ctx.fillStyle = `rgba(58,43,82,${fogA.toFixed(3)})`;
      ctx.fillRect(0, p2.screen.y, W, p1.screen.y - p2.screen.y);
    }
    const sc = p1.screen.scale;
    if (seg.decorL) drawDecor(ctx, cx1 - r1 * 1.35, p1.screen.y, r1, seg.decorL.kind, seg.decorL.color, seg.decorL.h, seg.decorL.text);
    if (seg.decorR) drawDecor(ctx, cx1 + r1 * 1.35, p1.screen.y, r1, seg.decorR.kind, seg.decorR.color, seg.decorR.h, seg.decorR.text);
    const list = sprites.get(seg.index);
    if (list) {
      for (const rv of list) {
        // car width = 16% of the road's full width on screen (r1 is the road
        // half-width in pixels) — NOT scale * ROAD_W, which misses the
        // screen-width factor and shrinks rivals to dots.
        const carW = Math.max(4, r1 * 0.32);
        const carX = cx1 + rv.x * r1;
        drawCar(ctx, carX, p1.screen.y, carW, rv.color, { number: rv.name.slice(0, 2) });
      }
    }
  }
}

function drawPlayerCar(ctx, G) {
  const race = G.race;
  const p = race.player;
  const w = 250;
  const x = W / 2 + p.x * 90;
  const y = H - 26;
  drawCar(ctx, x, y, w, p.color, { glow: '#ff2e88', number: 'YOU' });
  if (p.drifting) {
    // left of the car, clear of rivals ahead (they sit right of centre)
    text(ctx, 'DRIFT', x - w * 1.15, y - 170, 26, '#ffd166', 'center', 900, '#ff9f43');
  }
}

// --- HUD: dense readable text, every system on screen ---
function drawHud(ctx, G) {
  const race = G.race;
  const p = race.player;
  const st = standings(race);
  const pos = playerPosition(race);
  const speedKmh = Math.round((p.speed / 12000) * 320);
  const sector = race.track.segments[Math.floor(p.z / SEG_LEN) % race.track.segments.length].sector;
  panel(ctx, 16, 14, 300, 118);
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 30, 52, 34, '#ffffff', 'left', 900);
  text(ctx, sector, 30, 80, 17, '#ff2e88', 'left', 800);
  text(ctx, `LAP ${fmtTime(race.time - p.lapStart)}`, 30, 106, 16, '#e8e6f0', 'left', 700);
  text(ctx, `BEST ${fmtTime(p.best)}`, 30, 126, 16, '#7ef0c1', 'left', 700);
  panel(ctx, W / 2 - 130, 14, 260, 118);
  text(ctx, `${speedKmh}`, W / 2, 78, 58, '#ffffff', 'center', 900, '#ff2e88');
  text(ctx, 'KM/H', W / 2 + 82, 78, 16, '#e8e6f0', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W / 2 - 105, 96, 210, 12);
  ctx.fillStyle = p.nitro > 0.25 ? '#22d3ee' : '#ff2e88';
  ctx.fillRect(W / 2 - 105, 96, 210 * p.nitro, 12);
  text(ctx, 'NITRO', W / 2 - 105, 126, 14, '#22d3ee', 'left', 800);
  if (p.nitroTime > 0.2) text(ctx, 'NITRO!', W / 2 + 105, 126, 14, '#22d3ee', 'right', 900);
  panel(ctx, W - 316, 14, 300, 218);
  text(ctx, `P${pos}/8`, W - 300, 56, 36, '#ffffff', 'left', 900);
  text(ctx, `CHAMP ${G.champPts} PTS`, W - 190, 52, 16, '#ffd166', 'left', 800);
  st.forEach((e, i) => {
    const y = 82 + i * 17;
    text(ctx, `${i + 1}`, W - 300, y, 14, e.isPlayer ? '#ff2e88' : '#e8e6f0', 'left', 900);
    text(ctx, e.name, W - 276, y, 14, e.isPlayer ? '#ffffff' : '#c9c4de', 'left', 800);
    text(ctx, e.gap ? fmtGap(e.gap) : 'LEADER', W - 36, y, 14, '#8f88ab', 'right', 700);
  });
  const prog = (p.lap - 1 + (p.z / race.track.length)) / LAPS;
  ctx.fillStyle = 'rgba(12,8,28,0.72)';
  ctx.fillRect(16, H - 44, W - 32, 12);
  ctx.fillStyle = '#ff2e88';
  ctx.fillRect(16, H - 44, (W - 32) * clamp(prog, 0, 1), 12);
  for (let l = 1; l < LAPS; l += 1) {
    const lx = 16 + ((W - 32) * l) / LAPS;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx - 1, H - 48, 2, 20);
  }
  text(ctx, `RAIN ${G.track.def.rain >= 1 ? 'HEAVY' : 'LIGHT'}`, 16, H - 56, 14, '#22d3ee', 'left', 800);
  text(ctx, `DRIFT +${Math.round(p.driftScore)}`, W / 2 - 60, H - 56, 14, '#ffd166', 'left', 800);
  if (p.scraping) text(ctx, `SCRAPE ${p.scrapeTime.toFixed(1)}s`, W - 16, H - 56, 16, '#ff7847', 'right', 900, '#ff7847');
  else if (p.draftTime > 0.2) text(ctx, 'DRAFT +SPEED', W - 16, H - 56, 16, '#22d3ee', 'right', 900, '#22d3ee');
}

function drawMenu(ctx, G) {
  drawSky(ctx, G);
  ctx.fillStyle = 'rgba(12,8,28,0.45)';
  ctx.fillRect(0, 0, W, H);
  G.hits = [];
  text(ctx, 'SENJA HARBOR GP', W / 2, 92, 64, '#ffffff', 'center', 900, '#ff2e88');
  text(ctx, 'HARBOR CHAMPIONSHIP · 2 TRACKS · 8 CARS · 3 LAPS', W / 2, 126, 20, '#ffd166', 'center', 800);
  TRACKS.forEach((t, i) => {
    const x = 150 + i * 500;
    const sel = G.trackIdx === i;
    panel(ctx, x, 160, 460, 120, sel ? 'rgba(255,46,136,0.20)' : 'rgba(12,8,28,0.72)', sel ? '#ff2e88' : 'rgba(255,255,255,0.25)');
    text(ctx, t.name, x + 20, 200, 30, '#ffffff', 'left', 900);
    text(ctx, t.sub, x + 20, 228, 15, '#c9c4de', 'left', 700);
    text(ctx, `RAIN ${t.rain >= 1 ? 'HEAVY' : 'LIGHT'} · 9 SECTORS`, x + 20, 256, 15, '#22d3ee', 'left', 800);
    if (sel) text(ctx, 'SELECTED', x + 440, 200, 15, '#ff2e88', 'right', 900);
    G.hits.push({ x, y: 160, w: 460, h: 120, action: `track:${i}` });
  });
  PLAYER_CARS.forEach((c, i) => {
    const x = 150 + i * 330;
    const sel = G.carIdx === i;
    panel(ctx, x, 300, 310, 170, sel ? 'rgba(255,46,136,0.20)' : 'rgba(12,8,28,0.72)', sel ? '#ff2e88' : 'rgba(255,255,255,0.25)');
    drawCar(ctx, x + 155, 372, 130, c.color, { glow: sel ? c.color : null });
    text(ctx, c.name, x + 20, 406, 24, '#ffffff', 'left', 900);
    text(ctx, c.desc, x + 20, 426, 14, '#c9c4de', 'left', 700);
    // stat bars: the car trade-off as readable numbers, not just a tagline
    const bars = [['SPD', c.top], ['ACC', c.accel], ['GRP', c.grip]];
    bars.forEach((b, j) => {
      const bx = x + 20 + j * 100;
      text(ctx, b[0], bx, 452, 10, '#8f88ab', 'left', 800);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(bx + 26, 444, 58, 8);
      ctx.fillStyle = '#ff2e88';
      ctx.fillRect(bx + 26, 444, 58 * clamp((b[1] - 0.9) / 0.2, 0.05, 1), 8);
    });
    G.hits.push({ x, y: 300, w: 310, h: 170, action: `car:${i}` });
  });
  panel(ctx, 150, 482, 980, 118);
  text(ctx, 'CHAMPIONSHIP STANDINGS', 170, 510, 18, '#ffd166', 'left', 900);
  text(ctx, `POINTS 10-8-6-5-4-3-2-1 · ROUND ${G.raceNum} OF 2`, 170, 534, 14, '#c9c4de', 'left', 700);
  G.champTable.slice(0, 8).forEach((r, i) => {
    const x = 170 + i * 122;
    text(ctx, `${i + 1}. ${r.name}`, x, 564, 15, r.name === 'YOU' ? '#ff2e88' : '#e8e6f0', 'left', 900);
    text(ctx, `${r.pts} PTS`, x, 586, 15, '#ffffff', 'left', 800);
  });
  panel(ctx, W / 2 - 190, 612, 380, 56, '#ff2e88', '#ff2e88');
  text(ctx, G.raceNum === 1 ? 'START CHAMPIONSHIP' : 'START ROUND 2', W / 2, 648, 26, '#ffffff', 'center', 900);
  G.hits.push({ x: W / 2 - 190, y: 612, w: 380, h: 56, action: 'start' });
  text(ctx, 'ARROWS / WASD drive · SPACE nitro · ENTER start', W / 2, 696, 15, '#8f88ab', 'center', 700);
}

function drawCountdown(ctx, G) {
  const n = G.countNum;
  text(ctx, 'GET READY', W / 2, 150, 40, '#ffffff', 'center', 900, '#ff2e88');
  // lights accumulate 1 -> 2 -> 3, then all green at GO
  const lit = n > 0 ? 4 - n : 3;
  for (let i = 0; i < 3; i += 1) {
    const x = W / 2 - 90 + i * 90;
    const on = i < lit;
    ctx.fillStyle = on ? (n > 0 ? '#ff2e88' : '#7ef0c1') : '#3a3450';
    if (on) { ctx.shadowColor = n > 0 ? '#ff2e88' : '#7ef0c1'; ctx.shadowBlur = 24; }
    ctx.beginPath();
    ctx.arc(x, 195, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  text(ctx, n > 0 ? String(n) : 'GO!', W / 2, 395, 130, n > 0 ? '#ff2e88' : '#7ef0c1', 'center', 900, n > 0 ? '#ff2e88' : '#7ef0c1');
  text(ctx, `${G.track.def.name} · ROUND ${G.raceNum} OF 2 · REVERSE GRID P8`, W / 2, 448, 20, '#e8e6f0', 'center', 800);
  text(ctx, 'LIGHTS OUT IN 3… 2… 1…', W / 2, 480, 16, '#8f88ab', 'center', 700);
}

function drawFinish(ctx, G) {
  const race = G.race;
  const p = race.player;
  const pos = playerPosition(race);
  const pts = G.champPts;
  ctx.fillStyle = 'rgba(12,8,28,0.82)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'RACE COMPLETE', W / 2, 96, 56, '#ffffff', 'center', 900, '#ff2e88');
  text(ctx, `FINISH P${pos} OF 8 · ${G.track.def.name} · ROUND ${G.raceNum} OF 2`, W / 2, 132, 20, '#ffd166', 'center', 800);
  panel(ctx, W / 2 - 420, 160, 840, 250);
  const stats = [
    ['TOTAL', fmtTime(p.finishTime || race.time)],
    ['BEST LAP', fmtTime(p.best)],
    ['OVERTAKES', `${p.overtakes}`],
    ['TOP SPEED', `${Math.round((p.topSpeed / 12000) * 320)} km/h`],
    ['DRAFT', `${p.draftTime.toFixed(1)}s`],
    ['NITRO BOOST', `${p.nitroTime.toFixed(1)}s`],
    ['STYLE', `${Math.round(p.driftScore)}`],
    ['GRADE', gradeFor(p.driftScore, p.best)],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 390 + (i % 4) * 210;
    const y = 210 + Math.floor(i / 4) * 90;
    text(ctx, k, x, y, 15, '#8f88ab', 'left', 800);
    text(ctx, v, x, y + 34, 26, i === 7 ? '#ff2e88' : '#ffffff', 'left', 900);
  });
  text(ctx, `CHAMPIONSHIP +${pts} PTS · TOTAL ${G.champTotal} PTS · P${G.champPos} OF 8`, W / 2, 372, 18, '#ffd166', 'center', 800);
  text(ctx, G.raceNum === 1 ? 'NEXT: STORM QUAY · ROUND 2 OF 2' : 'CHAMPIONSHIP COMPLETE · HARBOR CHAMPION CROWNED', W / 2, 398, 16, '#22d3ee', 'center', 800);
  text(ctx, 'ENTER — race again · M — menu', W / 2, 470, 16, '#8f88ab', 'center', 700);
}

export function render(ctx, G) {
  ctx.clearRect(0, 0, W, H);
  if (G.mode === 'menu') {
    drawMenu(ctx, G);
  } else if (G.mode === 'countdown') {
    drawSky(ctx, G);
    renderRoad(ctx, G);
    drawPlayerCar(ctx, G);
    drawCountdown(ctx, G);
  } else if (G.mode === 'finish') {
    drawSky(ctx, G);
    renderRoad(ctx, G);
    drawFx(ctx, G.particles);
    drawFinish(ctx, G);
  } else {
    drawSky(ctx, G);
    renderRoad(ctx, G);
    drawPlayerCar(ctx, G);
    drawFx(ctx, G.particles);
    drawRain(ctx, G.particles);
    drawHud(ctx, G);
  }
}
