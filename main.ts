// Sunfall Duel — hand-in program for the make.fun best-card-game bounty.
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser; no network, no build step). This program copies game/
// and screenshots/ beside it into the output folder and writes the
// dossier the judge reads, using the kit library in vendor/ unchanged.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ENTRY_TITLE = 'Sunfall Duel — Cards of the Four Skies';
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyEntryPart(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`Sunfall Duel hand-in: ${name}/ is missing beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyEntryPart('game');
copyEntryPart('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`${ENTRY_TITLE}: dossier.json written (${dossier.length} bytes)`);
