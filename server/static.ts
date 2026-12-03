/**
 * Em produção, o mesmo servidor entrega o site (pasta dist/ gerada por
 * `npm run build`), a API (/api) e as partidas online (/ws) — tudo no mesmo
 * endereço, sem CORS e sem configurar URLs.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ROOT = resolve(fileURLToPath(new URL('../dist', import.meta.url)));

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

export const SITE_AVAILABLE = existsSync(join(ROOT, 'index.html'));

/** Tenta servir um arquivo do site. Retorna false se não for o caso. */
export function serveStatic(req: IncomingMessage, res: ServerResponse): boolean {
  if (!SITE_AVAILABLE || (req.method !== 'GET' && req.method !== 'HEAD')) return false;
  let path: string;
  try {
    path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  } catch {
    return false;
  }
  if (path.startsWith('/api/') || path === '/ws') return false;

  // Impede sair da pasta do site (ex.: /../server/data/db.json).
  let file = resolve(ROOT, '.' + normalize(path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return false;
  // Uma pasta com index.html próprio é uma página à parte; sem a barra final,
  // redireciona para que os caminhos relativos dela funcionem.
  if (file !== ROOT && existsSync(file) && statSync(file).isDirectory() && existsSync(join(file, 'index.html'))) {
    if (!path.endsWith('/')) {
      res.writeHead(301, { Location: path + '/' });
      res.end();
      return true;
    }
    file = join(file, 'index.html');
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(ROOT, 'index.html');

  // Só os arquivos do jogo em dist/assets têm hash no nome.
  const isAsset = file.startsWith(join(ROOT, 'assets') + sep);
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    // Arquivos de assets têm hash no nome: podem ficar em cache para sempre.
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
  return true;
}
