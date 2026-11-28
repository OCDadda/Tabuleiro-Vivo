// Copia o motor Stockfish (WASM, licença GPLv3) de node_modules para public/engine,
// de onde o navegador o carrega num Web Worker. Roda antes de dev e build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'stockfish');
const out = join(root, 'public', 'engine');
const files = [
  ['src/stockfish-17.1-lite-single-03e3232.js', 'stockfish-17.1-lite-single-03e3232.js'],
  ['src/stockfish-17.1-lite-single-03e3232.wasm', 'stockfish-17.1-lite-single-03e3232.wasm'],
  ['Copying.txt', 'COPYING-stockfish.txt'],
  ['AUTHORS', 'AUTHORS-stockfish.txt'],
];

if (!existsSync(src)) {
  console.warn('[engine] pacote stockfish não encontrado — a análise de lances ficará indisponível.');
  process.exit(0);
}
mkdirSync(out, { recursive: true });
for (const [from, to] of files) copyFileSync(join(src, from), join(out, to));
console.log('[engine] Stockfish copiado para public/engine');
