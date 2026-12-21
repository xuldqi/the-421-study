// Entry program for the escape-room submission (Node 22, standard library only).
//
// The playable game lives in game/ as static files. Running this file stages
// game/ and screenshots/ into the output folder and produces dossier.json
// through the vendored kit helper in vendor/makefun-game.ts (copied from the
// competition kit unchanged, as the bounty requires).
//
// Try it locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader sets the output folder to /output by default.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageFolder(name: string): void {
  const source = join(rootDir, name);
  if (!existsSync(source)) return;
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
stageFolder('game');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
stageFolder('screenshots');

// Caps the scorer applies to this bounty.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Escape room staged into ${outputDir} with dossier.json`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Escape room dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
