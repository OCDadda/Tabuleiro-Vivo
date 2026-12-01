/**
 * Stockfish (pacote npm "stockfish", build lite de uma thread) rodando no Node,
 * para scripts como o gerador de problemas. Não é usado pelo jogo.
 *
 *   const sf = await Engine.start();
 *   const lines = await sf.analyse(fen, { depth: 12, multipv: 2 });
 *   // [{ move: 'e2e4', cp: 34, mate: null, pv: ['e2e4', ...] }, ...]  (do lado a jogar)
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const ENGINE = 'stockfish-17.1-lite-single-03e3232';

export class Engine {
  static async start() {
    const dir = join(dirname(require.resolve('stockfish/package.json')), 'src');
    const jsPath = join(dir, `${ENGINE}.js`);
    const parts = readdirSync(dir).filter((f) => f.startsWith(`${ENGINE}-part-`) && f.endsWith('.wasm')).sort();
    const wasmBinary = parts.length ? Buffer.concat(parts.map((f) => readFileSync(join(dir, f)))) : readFileSync(join(dir, `${ENGINE}.wasm`));
    const init = require(jsPath);
    const mod = { locateFile: (p) => (p.includes('.wasm') ? join(dir, `${ENGINE}.wasm`) : jsPath), wasmBinary };
    const Stockfish = typeof init === 'function' ? init() : init;
    await Stockfish(mod);
    while (mod._isReady && !mod._isReady()) await new Promise((r) => setTimeout(r, 10));
    const e = new Engine(mod);
    await e.cmd('uci', (l) => l === 'uciok');
    await e.cmd('isready', (l) => l === 'readyok');
    return e;
  }

  constructor(mod) {
    this.mod = mod;
    this.waiter = null;
    mod.listener = (line) => {
      if (typeof line !== 'string') return;
      if (this.waiter) this.waiter(line);
    };
  }

  send(c) {
    this.mod.ccall('command', null, ['string'], [c], { async: /^go\b/.test(c) });
  }

  cmd(c, done) {
    return new Promise((resolve) => {
      const lines = [];
      this.waiter = (l) => {
        lines.push(l);
        if (done(l)) {
          this.waiter = null;
          resolve(lines);
        }
      };
      setImmediate(() => this.send(c));
    });
  }

  async newGame() {
    this.send('ucinewgame');
    await this.cmd('isready', (l) => l === 'readyok');
  }

  /** Linhas principais do lado a jogar, da melhor para a pior. */
  async analyse(fen, { depth = 12, multipv = 1 } = {}) {
    this.send(`setoption name MultiPV value ${multipv}`);
    this.send(`position fen ${fen}`);
    const lines = await this.cmd(`go depth ${depth}`, (l) => l.startsWith('bestmove'));
    const best = new Map();
    for (const l of lines) {
      if (!l.startsWith('info') || !l.includes(' pv ')) continue;
      const d = Number(/ depth (\d+)/.exec(l)?.[1] ?? 0);
      const k = Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1);
      const cp = / score cp (-?\d+)/.exec(l);
      const mate = / score mate (-?\d+)/.exec(l);
      const pv = l.split(' pv ')[1].trim().split(/\s+/);
      const prev = best.get(k);
      if (!prev || d >= prev.depth) best.set(k, { depth: d, move: pv[0], pv, cp: cp ? Number(cp[1]) : null, mate: mate ? Number(mate[1]) : null });
    }
    return [...best.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  }

  quit() {
    try {
      this.send('quit');
    } catch {
      /* já saiu */
    }
  }
}

/** Valor comparável em centipeões (mate vira um número grande). */
export function scoreOf(line) {
  if (!line) return -100000;
  if (line.mate !== null) return line.mate > 0 ? 100000 - line.mate * 100 : -100000 - line.mate * 100;
  return line.cp ?? 0;
}
