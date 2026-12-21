// Hand-in program for 《四点二十一分》 (The 4:21 Study), Node 22, no deps.
//
// The game itself is plain static files under game/. This program is only
// the courier: it copies game/ and screenshots/ into the output folder the
// grader hands us (MAKEFUN_OUTPUT_DIR when run by hand, /output there),
// then asks the vendored kit helper to describe what was staged and drops
// that description beside the files as dossier.json.
//
// Local rehearsal:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy one folder of the entry into the output, if it is there at all.
// A missing folder is the dossier builder's problem to report, not ours.
function stage(name: string): void {
  const from = join(here, name);
  if (existsSync(from)) cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
stage('game');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
stage('screenshots');

// The ceilings this bounty scores against: a lean text budget, four
// screenshots of at most 256 KiB each, and a generous cap on game files.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  // One line a human can sanity-check against the folder they just staged.
  console.log(`The 4:21 Study is staged in ${outDir} (game/ + screenshots/ + dossier.json).`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Dossier refused, nothing handed in: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
