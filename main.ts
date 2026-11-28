// Flipfall Isles' hand-in program (Node 22+, standard library only): copies the
// static game and its screenshots to the output directory and writes the
// make.fun dossier the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play the game with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The bounty's caps: 160 KiB of source text, up to four screenshots of 256 KiB
// each, and the game/ limits the scorer itself enforces.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written: ${dossier.length} bytes`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
