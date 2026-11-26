// Hearth Household Ledger — competition hand-in entrypoint (Node 22 stdlib only).
// Copies static app/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and emits
// a deterministic dossier.json via the vendored make.fun frontend library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
} as const;

function copyTree(sourceName: string, required: boolean): void {
  const srcPath = join(repoRoot, sourceName);
  const dstPath = join(targetDir, sourceName);
  if (!existsSync(srcPath)) {
    if (required) throw new Error(`Missing required directory: ${sourceName}`);
    mkdirSync(dstPath, { recursive: true });
    return;
  }
  cpSync(srcPath, dstPath, { recursive: true });
}

function packageEntry(): void {
  mkdirSync(targetDir, { recursive: true });
  copyTree('app', true);
  copyTree('screenshots', false);

  const dossierBytes = buildDossier(targetDir, DOSSIER_CAPS);
  writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
}

packageEntry();
