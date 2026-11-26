// AURORA RUN — Fjord Courier: a make.fun best-flight-game entry (Node 24, stdlib only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network
// request). This program hands it in: it copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json with the vendored
// make.fun library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a plain sentence when the entry is incomplete, instead of
// letting the dossier builder throw a bare cap error halfway through.
if (!existsSync(join(here, 'game', 'index.html'))) {
  throw new Error('AURORA RUN: game/index.html is missing — nothing to hand in.');
}
if (!existsSync(join(here, 'screenshots')) || readdirSync(join(here, 'screenshots')).length === 0) {
  throw new Error('AURORA RUN: screenshots/ is empty — the judge needs real renders of the game.');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

// One line of proof on stdout: what was handed in and how big it is.
const shotNames = readdirSync(join(out, 'screenshots')).sort();
const shotBytes = shotNames.reduce((sum, name) => sum + statSync(join(out, 'screenshots', name)).size, 0);
console.log(`AURORA RUN handed in: ${shotNames.length} screenshots (${shotBytes} bytes), dossier ${statSync(join(out, 'dossier.json')).size} bytes -> ${out}`);
