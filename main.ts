// Flipfall Isles' hand-in (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser loads offline (game/index.html and its ES modules,
// no library and no network request). This program copies game/ and screenshots/ beside it into
// MAKEFUN_OUTPUT_DIR (or /output) and writes dossier.json, the summary the judge reads, using the
// vendored make.fun library. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, openSync, readSync, closeSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: 160 KiB of source text, 4 screenshots of at most 256 KiB each, 993 files and
// 48 MiB under game/, and no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal; say which files break a rule, then its own words.
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
  for (const line of checkEntry(out, caps)) console.error(`  ${line}`);
  console.error(`  (buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

/** A short, independent pass over the entry's caps, for a readable refusal report. */
function checkEntry(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  try {
    const files: string[] = [];
    let total = 0;
    const walk = (rel: string): void => {
      for (const entry of readdirSync(join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) found.push(`game/${path}: path too long`);
        if (entry.isDirectory()) walk(path);
        else if (entry.isFile()) {
          files.push(path);
          total += lstatSync(join(gameDir, path)).size;
        }
      }
    };
    walk('');
    if (files.length > (caps.game_max_files ?? 993)) found.push(`game/ has ${files.length} files (max ${caps.game_max_files})`);
    if (total > (caps.game_max_bytes ?? 50331648)) found.push(`game/ is ${total} bytes (max ${caps.game_max_bytes})`);
    if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  } catch {
    found.push('game/ cannot be read');
  }
  const shots = join(dir, 'screenshots');
  if (!existsSync(shots)) found.push('screenshots/ is missing');
  else {
    const names = readdirSync(shots).filter((n) => !n.startsWith('.')).sort();
    if (names.length === 0) found.push('screenshots/ holds no image');
    if (names.length > (caps.screenshots?.max ?? 4)) found.push(`screenshots/ has ${names.length} files (max ${caps.screenshots?.max})`);
    for (const name of names) {
      const path = join(shots, name);
      const size = lstatSync(path).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots?.max_bytes})`);
      const head = Buffer.alloc(4);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 4, 0);
      } finally {
        closeSync(fd);
      }
      const png = head[0] === 0x89 && head[1] === 0x50;
      const jpeg = head[0] === 0xff && head[1] === 0xd8;
      if (!png && !jpeg) found.push(`screenshots/${name} is not a PNG or JPEG`);
    }
  }
  return found;
}
