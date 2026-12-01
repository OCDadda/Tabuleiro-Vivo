import { useEffect, useMemo, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { engine } from './engine';
import { buildReview, type GameReviewData } from './review';
import type { PositionAnalysis } from './engine';

/**
 * Analisa todas as posições da partida com o Stockfish, da primeira à última,
 * e monta a revisão. O motor guarda o que já analisou durante a partida,
 * então a revisão aproveita esse trabalho.
 */
export function useGameReview(moves: Move[], startFen: string) {
  const fens = useMemo(() => {
    const c = new Chess(startFen);
    const out = [c.fen()];
    for (const m of moves) {
      c.move(m);
      out.push(c.isGameOver() ? '' : c.fen());
    }
    return out;
  }, [moves, startFen]);
  const [analyses, setAnalyses] = useState<(PositionAnalysis | null)[]>(() => fens.map(() => null));
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const acc: (PositionAnalysis | null)[] = fens.map(() => null);
    setAnalyses(acc.slice());
    setDone(0);
    (async () => {
      for (let i = 0; i < fens.length && !cancelled; i++) {
        if (fens[i]) {
          const a = await engine.analyze(fens[i]);
          if (cancelled) return;
          if (!a) {
            setFailed(true);
            return;
          }
          acc[i] = a;
        }
        setAnalyses(acc.slice());
        setDone(i + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fens]);

  const data: GameReviewData = useMemo(() => buildReview(startFen, moves, analyses), [startFen, moves, analyses]);
  return { data, analyses, progress: fens.length ? done / fens.length : 1, done: done >= fens.length, failed, status: engine.status };
}
