// Streak Strikers — the hand-in program (Node 22, standard library only).
//
// The game is the static files in game/ beside this file (game/index.html
// and its ES modules, no libraries and no network request), plus the four
// screenshots in screenshots/. This program hands the entry in: it empties
// the output directory's CONTENTS (the directory itself is never removed),
// copies game/ and screenshots/ into it, and writes dossier.json there with
// the vendored make.fun library.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game itself with any static server, e.g.:
//   python3 -m http.server 8080 --directory game

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Empty the output directory's contents, keeping the directory itself.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) rmSync(join(out, entry), { recursive: true, force: true });

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: text_max_bytes shapes the dossier bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files
// in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`(caps: text ${caps.text_max_bytes} B, screenshots ${caps.screenshots?.max} x ${caps.screenshots?.max_bytes} B, game ${caps.game_max_files} files / ${caps.game_max_bytes} B, paths ${GAME_PATH_MAX_BYTES} B, index.html ${INDEX_HTML_MAX_BYTES} B; dossier max ${DOSSIER_MAX_BYTES} B / ${DOSSIER_MAX_IMAGES} images)`);
  process.exitCode = 1;
}
