import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { engine } from './engine';
import { classifyMove, isSacrifice, type Classification } from './classify';
import { parseUci } from '../chess/core';

export interface MoveAnalysis extends Classification {
  bestSan: string | null;
  depth: number;
}

/**
 * Classifica os lances de uma partida com o Stockfish, em segundo plano.
 * Analisa primeiro o lance mais recente e guarda os resultados por posição,
 * então desfazer/refazer não repete trabalho.
 */
export function useMoveAnalysis(moves: Move[], startFen: string, enabled: boolean) {
  const [, setVersion] = useState(0);
  const results = useRef(new Map<string, MoveAnalysis | 'error'>());
  const [status, setStatus] = useState(engine.status);

  const plies = useMemo(() => {
    const c = new Chess(startFen);
    return moves.map((m) => {
      const before = c.fen();
      c.move(m);
      return {
        key: `${before}|${m.lan}`,
        before,
        after: c.fen(),
        move: m,
        state: c.isCheckmate() ? ('checkmate' as const) : c.isDraw() || c.isStalemate() ? ('draw' as const) : null,
      };
    });
  }, [moves, startFen]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      for (let i = plies.length - 1; i >= 0 && !cancelled; i--) {
        const p = plies[i];
        if (results.current.has(p.key)) continue;
        const before = await engine.analyze(p.before);
        setStatus(engine.status);
        if (cancelled) return;
        if (!before) {
          results.current.set(p.key, 'error');
          setVersion((v) => v + 1);
          return;
        }
        const after = p.state ? null : await engine.analyze(p.after);
        if (cancelled) return;
        const chessBefore = new Chess(p.before);
        const cls = classifyMove(p.move.lan, before, after, isSacrifice(chessBefore, p.move), p.state);
        if (!cls) {
          results.current.set(p.key, 'error');
        } else {
          let bestSan: string | null = null;
          if (cls.bestUci) {
            try {
              bestSan = chessBefore.move(parseUci(cls.bestUci)).san;
            } catch {
              bestSan = null;
            }
          }
          results.current.set(p.key, { ...cls, bestSan, depth: before.depth });
        }
        setVersion((v) => v + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [plies, enabled]);

  const byPly: (MoveAnalysis | 'pending' | 'error' | undefined)[] = plies.map((p) => (enabled ? results.current.get(p.key) ?? 'pending' : undefined));
  return { byPly, status };
}
