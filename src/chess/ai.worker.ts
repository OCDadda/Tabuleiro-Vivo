/// <reference lib="webworker" />
import { chooseMove, type AiLevel } from './ai';

self.onmessage = (e: MessageEvent<{ id: number; fen: string; level: AiLevel }>) => {
  const { id, fen, level } = e.data;
  try {
    const choice = chooseMove(fen, level);
    (self as DedicatedWorkerGlobalScope).postMessage({ id, uci: choice?.uci ?? null });
  } catch (err) {
    (self as DedicatedWorkerGlobalScope).postMessage({ id, uci: null, error: String(err) });
  }
};
