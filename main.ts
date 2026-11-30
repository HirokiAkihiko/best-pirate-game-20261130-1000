// Brinewake — Powder & Plunder: the hand-in program (Node 22, stdlib only).
//
// The game itself is the game/ folder beside this file: plain static
// files a desktop browser opens offline. This program hands it in by
// copying game/ and screenshots/ into the output folder and writing
// dossier.json there with the vendored make.fun library, exactly as
// the bounty asks.
//
//   node serve.ts                                   play it locally
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   hand it in

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the playable game first, then the screenshots beside it.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
const localShots = join(repoDir, 'screenshots');
if (existsSync(localShots)) {
  cpSync(localShots, join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for a game entry: at most 4 screenshots of at
// most 256 KiB each, at most 993 files and 48 MiB under game/, and
// no path under game/ longer than 1000 bytes.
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
  console.log('Brinewake handed in: game/, screenshots/ and dossier.json are in', outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('Brinewake hand-in refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
