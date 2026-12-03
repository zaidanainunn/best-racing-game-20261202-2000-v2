// Particles: rain, tire spray, drift smoke, barrier sparks, finish confetti.
// All spawns draw from one seeded RNG; updates use the fixed timestep, so a
// staged shot renders the same particles on every run.
import { rng, range, clamp } from './random.js';

export function createParticles(seed) {
  return { rand: rng(seed), rain: [], smoke: [], sparks: [], confetti: [] };
}

function initRain(P, count, w, h, strength) {
  P.rain = [];
  for (let i = 0; i < count; i += 1) {
    P.rain.push({
      x: P.rand() * w, y: P.rand() * h,
      len: 10 + P.rand() * 14, speed: 520 + P.rand() * 320,
      slant: -0.18 - P.rand() * 0.1, a: 0.12 + P.rand() * 0.22,
    });
  }
  P.rainStrength = strength;
}

export function updateRain(P, dt, w, h) {
  if (!P.rain.length) initRain(P, 130, w, h, P.rainStrength ?? 0.6);
  for (const d of P.rain) {
    d.y += d.speed * dt;
    d.x += d.slant * d.speed * dt;
    if (d.y > h + 20) { d.y = -20; d.x = P.rand() * (w + 100); }
    if (d.x < -20) d.x = w + 10;
  }
}

export function drawRain(ctx, P) {
  ctx.save();
  ctx.lineWidth = 1;
  for (const d of P.rain) {
    ctx.strokeStyle = `rgba(200,190,255,${d.a})`;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.slant * d.len, d.y + d.len);
    ctx.stroke();
  }
  ctx.restore();
}

export function puffSmoke(P, x, y, big) {
  P.smoke.push({ x, y, r: 6 + P.rand() * 8, vy: -30 - P.rand() * 30, vx: range(P.rand, -20, 20), life: 0.7, max: 0.7 });
  if (P.smoke.length > 90) P.smoke.shift();
}

export function sparkBurst(P, x, y) {
  for (let i = 0; i < 6; i += 1) {
    P.sparks.push({
      x, y, vx: range(P.rand, -260, 260), vy: range(P.rand, -260, 60),
      life: 0.4, max: 0.4,
    });
  }
  if (P.sparks.length > 120) P.sparks.splice(0, P.sparks.length - 120);
}

export function confettiBurst(P, w, count = 160) {
  const colors = ['#ff2e88', '#ffd166', '#22d3ee', '#7ef0c1', '#f5f0ff'];
  for (let i = 0; i < count; i += 1) {
    P.confetti.push({
      x: P.rand() * w, y: -20 - P.rand() * 160,
      vx: range(P.rand, -40, 40), vy: range(P.rand, 60, 180),
      s: 4 + P.rand() * 6, color: colors[i % colors.length],
      rot: P.rand() * Math.PI, vr: range(P.rand, -3, 3),
    });
  }
}

export function updateFx(P, dt, h) {
  for (const s of P.smoke) { s.y += s.vy * dt; s.x += s.vx * dt; s.r += 26 * dt; s.life -= dt; }
  P.smoke = P.smoke.filter((s) => s.life > 0);
  for (const s of P.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.life -= dt; }
  P.sparks = P.sparks.filter((s) => s.life > 0);
  for (const c of P.confetti) {
    c.y += c.vy * dt; c.x += c.vx * dt; c.rot += c.vr * dt;
    if (c.y > h + 10) { c.y = -10; c.x = P.rand() * 1280; }
  }
}

export function drawFx(ctx, P) {
  for (const s of P.smoke) {
    ctx.fillStyle = `rgba(220,215,235,${clamp(s.life / s.max, 0, 1) * 0.28})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of P.sparks) {
    ctx.fillStyle = `rgba(255,209,102,${clamp(s.life / s.max, 0, 1)})`;
    ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
  }
  for (const c of P.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }
}
