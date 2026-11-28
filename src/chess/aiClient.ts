/**
 * Executa a IA num Web Worker para não travar a interface. Se o worker não
 * puder ser criado ou falhar (alguns ambientes bloqueiam workers), a IA roda
 * na própria página — mais lenta, mas a partida nunca fica parada.
 */
import type { AiLevel } from './ai';
import { chooseMove } from './ai';

let worker: Worker | null = null;
let workerBroken = false;
let seq = 0;
const pending = new Map<number, { fen: string; level: AiLevel; resolve: (uci: string | null) => void }>();

function computeHere(fen: string, level: AiLevel): Promise<string | null> {
  // Deixa a interface desenhar o lance anterior antes de calcular.
  return new Promise((resolve) => setTimeout(() => resolve(chooseMove(fen, level)?.uci ?? null), 30));
}

function getWorker(): Worker | null {
  if (worker || workerBroken) return worker;
  try {
    worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; uci: string | null }>) => {
      pending.get(e.data.id)?.resolve(e.data.uci);
      pending.delete(e.data.id);
    };
    worker.onerror = (e) => {
      e.preventDefault?.();
      workerBroken = true;
      worker?.terminate();
      worker = null;
      const waiting = [...pending.values()];
      pending.clear();
      for (const p of waiting) computeHere(p.fen, p.level).then(p.resolve);
    };
    return worker;
  } catch {
    workerBroken = true;
    return null;
  }
}

export function requestAiMove(fen: string, level: AiLevel): Promise<string | null> {
  const w = getWorker();
  if (!w) return computeHere(fen, level);
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, { fen, level, resolve });
    w.postMessage({ id, fen, level });
  });
}
