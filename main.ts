// SENJA HARBOR GP: HARBOR CHAMPIONSHIP — hand-in program (Node 22, stdlib only).
// Copies game/ + screenshots/ beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files, or a path over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listRefusals() {
  const found = [];
  const gameDir = join(out, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  else if (lstatSync(join(gameDir, 'index.html')).size > 1048576) found.push('dossier cap: game/index.html is over 1 MiB');
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) found.push('dossier: screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((f) => !f.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
      if (lstatSync(join(shotsDir, name)).size > 262144) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
    }
  }
  let entries = 0;
  let bytes = 0;
  const stack = [gameDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const p = join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else if (e.isFile()) bytes += lstatSync(p).size;
    }
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 48 MiB)`);
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = listRefusals();
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of found) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
