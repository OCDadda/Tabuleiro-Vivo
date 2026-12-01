/**
 * Ponte com o motor Stockfish 17.1 (WASM, GPLv3), rodando num Web Worker
 * pelo protocolo UCI. Usado só para classificar lances já jogados — nunca
 * para sugerir o próximo lance durante a partida.
 *
 * Créditos: Stockfish (github.com/official-stockfish/Stockfish) e
 * stockfish.js (github.com/nmrugg/stockfish.js), ambos GPLv3.
 */
export const ENGINE_NAME = 'Stockfish 17.1';
export const ENGINE_FILE = 'engine/stockfish-17.1-lite-single-03e3232.js';
export const ANALYSIS_DEPTH = 12;

export interface EngineLine {
  /** Primeiro lance da variante, em UCI. */
  move: string;
  /** Avaliação do ponto de vista de quem joga na posição analisada. */
  cp: number | null;
  mate: number | null;
  /** Variante principal (UCI), quando disponível. */
  pv?: string[];
}

export interface PositionAnalysis {
  fen: string;
  depth: number;
  lines: EngineLine[];
}

type Job = { fen: string; depth: number; resolve: (a: PositionAnalysis | null) => void };

class Engine {
  private worker: Worker | null = null;
  private ready: Promise<boolean> | null = null;
  private queue: Job[] = [];
  private busy = false;
  private cache = new Map<string, PositionAnalysis>();
  status: 'idle' | 'loading' | 'ready' | 'unavailable' = 'idle';

  private start(): Promise<boolean> {
    if (this.ready) return this.ready;
    this.status = 'loading';
    this.ready = new Promise((resolve) => {
      try {
        const w = new Worker(new URL(ENGINE_FILE, document.baseURI));
        const timeout = setTimeout(() => {
          this.status = 'unavailable';
          resolve(false);
        }, 15_000);
        const onBoot = (e: MessageEvent) => {
          if (String(e.data) === 'readyok') {
            clearTimeout(timeout);
            w.removeEventListener('message', onBoot);
            this.status = 'ready';
            resolve(true);
          }
        };
        w.addEventListener('message', onBoot);
        w.onerror = () => {
          clearTimeout(timeout);
          this.status = 'unavailable';
          resolve(false);
        };
        w.postMessage('uci');
        w.postMessage('setoption name MultiPV value 2');
        w.postMessage('setoption name Hash value 16');
        w.postMessage('isready');
        this.worker = w;
      } catch {
        this.status = 'unavailable';
        resolve(false);
      }
    });
    return this.ready;
  }

  /** Analisa uma posição (fila sequencial, com cache por FEN). */
  analyze(fen: string, depth = ANALYSIS_DEPTH): Promise<PositionAnalysis | null> {
    const hit = this.cache.get(fen);
    if (hit && hit.depth >= depth) return Promise.resolve(hit);
    return new Promise((resolve) => {
      this.queue.push({ fen, depth, resolve });
      void this.pump();
    });
  }

  private async pump() {
    if (this.busy) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;
    const ok = await this.start();
    const result = ok ? await this.run(job.fen, job.depth) : null;
    if (result) this.cache.set(job.fen, result);
    job.resolve(result);
    this.busy = false;
    void this.pump();
  }

  private run(fen: string, depth: number): Promise<PositionAnalysis | null> {
    const w = this.worker!;
    return new Promise((resolve) => {
      const lines: EngineLine[] = [];
      let reached = 0;
      const guard = setTimeout(() => w.postMessage('stop'), 6000);
      const onMsg = (e: MessageEvent) => {
        const text = String(e.data);
        if (text.startsWith('info') && text.includes(' pv ')) {
          const m = text.match(/ depth (\d+).*? multipv (\d+).*? score (cp|mate) (-?\d+).*? pv (.+)$/);
          if (m) {
            const idx = Number(m[2]) - 1;
            reached = Math.max(reached, Number(m[1]));
            const pv = m[5].trim().split(/\s+/).slice(0, 10);
            lines[idx] = { move: pv[0], cp: m[3] === 'cp' ? Number(m[4]) : null, mate: m[3] === 'mate' ? Number(m[4]) : null, pv };
          }
        } else if (text.startsWith('bestmove')) {
          clearTimeout(guard);
          w.removeEventListener('message', onMsg);
          const best = text.split(' ')[1];
          // Posição sem lances (mate/afogamento): sem linhas.
          resolve({ fen, depth: reached, lines: best && best !== '(none)' ? lines.filter(Boolean) : [] });
        }
      };
      w.addEventListener('message', onMsg);
      w.postMessage(`position fen ${fen}`);
      w.postMessage(`go depth ${depth}`);
    });
  }
}

export const engine = new Engine();
