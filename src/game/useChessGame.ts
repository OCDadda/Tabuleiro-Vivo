/**
 * Estado de uma partida local ou contra a IA. Não conhece a interface:
 * a tela de partida só lê o estado e chama as ações.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move } from 'chess.js';
import { boardResult, moveToUci, timeoutResult, tryMove, type GameResult } from '../chess/core';
import { detectEvents, type TacticalEvent } from '../chess/tactics';
import { idsForHistory, type PieceIdMap } from '../chess/pieceIds';
import { requestAiMove } from '../chess/aiClient';
import { aiThinkMs, type AiSpeed } from '../chess/aiPace';
import type { AiLevel } from '../chess/ai';

export { TIME_CONTROLS, type TimeControlOption } from '../shared/timeControls';
import { TIME_CONTROLS } from '../shared/timeControls';

export interface GameConfig {
  mode: 'local' | 'ai';
  aiLevel: AiLevel;
  playerColor: Color;
  timeControlId: string;
}

interface Clock {
  w: number;
  b: number;
}

export interface MoveRecord {
  move: Move;
  events: TacticalEvent[];
}

export function useChessGame(config: GameConfig, aiSpeed: AiSpeed = 'natural') {
  const speedRef = useRef(aiSpeed);
  speedRef.current = aiSpeed;
  const tc = TIME_CONTROLS.find((t) => t.id === config.timeControlId) ?? TIME_CONTROLS[0];
  const hasClock = tc.initialMs > 0;
  const chessRef = useRef(new Chess());
  const [records, setRecords] = useState<MoveRecord[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [clock, setClock] = useState<Clock>({ w: tc.initialMs, b: tc.initialMs });
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const clockSnapshots = useRef<Clock[]>([]);
  const turnStartedAt = useRef<number | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const [aiThinking, setAiThinking] = useState(false);
  const version = useRef(0);

  const chess = chessRef.current;
  const fen = chess.fen();
  const turn = chess.turn();
  const ply = records.length;

  const ids: PieceIdMap = useMemo(
    () => idsForHistory(new Chess().fen(), records.map((r) => r.move)),
    [records],
  );

  const remaining = useCallback(
    (c: Color) => {
      if (!hasClock) return 0;
      const base = clock[c];
      if (!result && turnStartedAt.current !== null && chess.turn() === c) return Math.max(0, base - (now - turnStartedAt.current));
      return base;
    },
    [clock, now, result, hasClock, ply],
  );

  // Relógio: atualiza a exibição e detecta queda de bandeira.
  useEffect(() => {
    if (!hasClock || result || turnStartedAt.current === null) return;
    const id = setInterval(() => {
      const t = performance.now();
      setNow(t);
      const c = chessRef.current.turn();
      if (clockRef.current[c] - (t - (turnStartedAt.current ?? t)) <= 0) {
        setClock((cl) => ({ ...cl, [c]: 0 }));
        setResult(timeoutResult(chessRef.current, c));
      }
    }, 100);
    return () => clearInterval(id);
  }, [hasClock, result, ply]);

  const applyMove = useCallback(
    (uci: string): MoveRecord | null => {
      if (result) return null;
      const c = chessRef.current;
      const mover = c.turn();
      const before = clockRef.current;
      const move = tryMove(c, uci);
      if (!move) return null;
      version.current++;
      clockSnapshots.current.push(before);
      if (hasClock) {
        const t = performance.now();
        if (turnStartedAt.current !== null) {
          const spent = t - turnStartedAt.current;
          setClock((cl) => ({ ...cl, [mover]: Math.max(0, cl[mover] - spent) + tc.incrementMs }));
        }
        // O relógio começa a correr após o primeiro lance das brancas.
        turnStartedAt.current = t;
        setNow(t);
      }
      const events = detectEvents(c, move);
      const rec = { move, events };
      setRecords((r) => [...r, rec]);
      const res = boardResult(c);
      if (res) setResult(res);
      return rec;
    },
    [result, hasClock, tc.incrementMs],
  );

  const undo = useCallback(() => {
    const c = chessRef.current;
    if (records.length === 0) return;
    if (result && (result.reason === 'timeout' || result.reason === 'timeout-draw' || result.reason === 'resign')) return;
    let n = 1;
    if (config.mode === 'ai' && c.turn() === config.playerColor) {
      // Volta o lance da IA e o do jogador, retornando à vez do humano.
      if (records.length < 2) return;
      n = 2;
    }
    version.current++;
    setAiThinking(false);
    for (let i = 0; i < n; i++) c.undo();
    const snap = clockSnapshots.current[clockSnapshots.current.length - n];
    clockSnapshots.current = clockSnapshots.current.slice(0, clockSnapshots.current.length - n);
    if (hasClock && snap) {
      setClock(snap);
      turnStartedAt.current = records.length - n > 0 ? performance.now() : null;
    }
    setRecords((r) => r.slice(0, r.length - n));
    setResult(null);
  }, [records.length, result, config.mode, config.playerColor, hasClock]);

  const resign = useCallback((color: Color) => {
    if (result) return;
    version.current++;
    const winner: Color = color === 'w' ? 'b' : 'w';
    setResult({ result: winner === 'w' ? '1-0' : '0-1', winner, reason: 'resign' });
  }, [result]);

  const agreeDraw = useCallback(() => {
    if (result) return;
    version.current++;
    setResult({ result: '1/2-1/2', winner: null, reason: 'agreement' });
  }, [result]);

  // Vez da IA.
  const aiColor: Color | null = config.mode === 'ai' ? (config.playerColor === 'w' ? 'b' : 'w') : null;
  useEffect(() => {
    if (!aiColor || result || turn !== aiColor) return;
    const v = version.current;
    const started = performance.now();
    const target = aiThinkMs(
      speedRef.current,
      chessRef.current.history().length,
      chessRef.current.moves().length,
      hasClock ? clockRef.current[aiColor] : null,
    );
    setAiThinking(true);
    requestAiMove(fen, config.aiLevel).then((uci) => {
      const wait = Math.max(0, target - (performance.now() - started));
      setTimeout(() => {
        // Partida mudou (desfazer, abandono) ou outro pedido já jogou nesta posição.
        if (version.current !== v || chessRef.current.fen() !== fen) return;
        setAiThinking(false);
        if (uci) applyMove(uci);
      }, wait);
    });
  }, [aiColor, turn, fen, result, config.aiLevel, applyMove]);

  const legalMoves = useMemo(() => (result ? [] : chess.moves({ verbose: true })), [fen, result]);

  const lastRecord = records[records.length - 1] ?? null;
  const movable: Color | null = result || aiThinking ? null : config.mode === 'local' ? turn : turn === config.playerColor ? turn : null;

  return {
    chess,
    fen,
    turn,
    records,
    ids,
    result,
    legalMoves,
    movable,
    lastRecord,
    aiThinking,
    hasClock,
    timeControl: tc,
    remaining,
    clockRunning: hasClock && !result && turnStartedAt.current !== null,
    applyMove,
    undo,
    resign,
    agreeDraw,
    uciMoves: () => records.map((r) => moveToUci(r.move)),
    pgn: () => chess.pgn(),
    inCheck: chess.inCheck(),
  };
}

export type ChessGame = ReturnType<typeof useChessGame>;
