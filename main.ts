// Clockwork Orrery — hand-in program for the make.fun maze bounty.
//
// Copies the static game (game/) and its screenshots (screenshots/) from this
// repository into the output directory and writes dossier.json there with the
// kit's own buildDossier, so the dossier the judge reads is byte for byte the
// one the gate rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output. Node standard library only; nothing is installed before this runs.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps the bounty's gate scores with: a 160 KiB dossier text, at most four
// screenshots of 256 KiB, and a game tree of at most 993 entries / 48 MiB.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ in the repository — nothing to hand in`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

function guardScreenshots(): string[] {
  // The gate wants 3–4 whole JPEG/PNG renders, each at most 256 KiB, the
  // first by name the cover. Refuse to hand in a broken set rather than let
  // the sealed scorer discover it.
  const dir = join(repoRoot, 'screenshots');
  const shots = readdirSync(dir)
    .filter((name) => /\.(jpe?g|png)$/i.test(name) && !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
  }
  for (const name of shots) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > GATE_CAPS.screenshots.max_bytes) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    }
  }
  return shots;
}

function handIn(): void {
  const shots = guardScreenshots();
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `clockwork-orrery: handed in game/ + ${shots.length} screenshots ` +
    `(cover ${shots[0]}), dossier ${dossier.length} bytes`,
  );
}

handIn();
