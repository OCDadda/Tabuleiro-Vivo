import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Chess, type Square } from 'chess.js';
import { getPuzzle, getTrack, nextPuzzle, trackOf } from '../../shared/puzzles';
import { evaluateAttempt } from '../../chess/puzzle';
import { detectEvents } from '../../chess/tactics';
import { idsForHistory } from '../../chess/pieceIds';
import { COLOR_NAME_PT, findKing, formatSan, parseUci } from '../../chess/core';
import { Board } from '../components/Board';
import { Callout, FxLayer, useCallout, useFxQueue } from '../components/Fx';
import { Amount, EmptyState, PromotionDialog, CoachBubble } from '../components/common';
import { feedbackFor } from '../moveFeedback';
import { usePose } from '../usePose';
import { useStore } from '../../state/store';
import { economy } from '../../services/economy';
import { sound } from '../../audio/sound';
import { navigate } from '../router';
import { pickLine } from '../../shared/trainers';
import { useCoach } from './Training';
import { untilMidnightBR, usePuzzleQuota } from '../puzzleQuota';
import { FREE_DAILY_PUZZLES } from '../../shared/rewards';

import { t, tServer } from '../../i18n';
type Status = 'playing' | 'solved' | 'solution';

interface Feedback {
  tone: 'good' | 'bad' | 'info';
  /** Fala curta do treinador escolhido (tom), acima da explicação precisa. */
  coach?: string;
  text: string;
  notes?: string[];
}

export function PuzzleView({ id }: { id: string }) {
  const puzzle = getPuzzle(id);
  if (!puzzle) {
    return (
      <EmptyState title={t('Problema não encontrado')} action={<button className="btn" onClick={() => navigate('/treino')}>{t('Voltar ao treino')}</button>}>
        {t('Ele pode ter sido removido ou o endereço está incorreto.')}
      </EmptyState>
    );
  }
  return <PuzzleGate key={id} puzzleId={id} />;
}

/** Abre o problema no limite do dia; sem vaga, mostra o aviso (e a assinatura). */
function PuzzleGate({ puzzleId }: { puzzleId: string }) {
  const { open, quota } = usePuzzleQuota();
  const [state, setState] = useState<'checking' | 'ok' | 'blocked'>('checking');
  useEffect(() => {
    let alive = true;
    open(puzzleId).then((ok) => alive && setState(ok ? 'ok' : 'blocked'));
    return () => {
      alive = false;
    };
  }, [puzzleId]); // eslint-disable-line
  if (state === 'checking') return <p className="muted puzzle-checking">{t('Abrindo o problema…')}</p>;
  if (state === 'blocked') return <DailyLimitReached used={quota.used} />;
  return <PuzzleBoard puzzleId={puzzleId} />;
}

export function DailyLimitReached({ used }: { used: number }) {
  return (
    <div className="daily-limit">
      <div className="daily-limit__dots" aria-hidden="true">
        {Array.from({ length: FREE_DAILY_PUZZLES }, (_, i) => (
          <span key={i} className={i < used ? 'on' : ''} />
        ))}
      </div>
      <h1>{t('Você fez os {v} problemas de hoje', { v: FREE_DAILY_PUZZLES })}</h1>
      <p className="muted">
        {t('Novos problemas liberam em {untilMidnightBR}, à meia-noite de Brasília. Os de hoje continuam abertos para você rever.', { untilMidnightBR: untilMidnightBR() })}
      </p>
      <div className="row wrap">
        <button type="button" className="btn primary" onClick={() => navigate('/treino')}>
          {t('Voltar ao treino')}
        </button>
        <button type="button" className="btn" onClick={() => navigate('/treino/assinatura')}>
          {t('Conhecer a assinatura')}
        </button>
      </div>
    </div>
  );
}

/** Modo desafio diário: sem cota, sem moedas e sem "Próximo"; o painel de resultado vem de fora. */
export interface DailyMode {
  title: string;
  onFinish(r: { solved: boolean; mistakes: number; hints: number }): void;
  panel: ReactNode;
}

export function PuzzleBoard({ puzzleId, daily }: { puzzleId: string; daily?: DailyMode }) {
  const puzzle = getPuzzle(puzzleId)!;
  const store = useStore();
  const coach = useCoach();
  const { settings, equipped, reducedMotion } = store;
  const [line, setLine] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>('playing');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [viewedSolution, setViewedSolution] = useState(false);
  const [wrongSquares, setWrongSquares] = useState<Square[]>([]);
  const [busy, setBusy] = useState(false);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [reward, setReward] = useState<{ text: string; amount?: number; error?: boolean } | null>(null);
  const fx = useFxQueue(settings.animations && !reducedMotion, settings.animSpeed);
  const { callout, show } = useCallout();
  const pose = usePose();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const startColor = new Chess(puzzle.fen).turn();

  const { chess, moves } = useMemo(() => {
    const c = new Chess(puzzle.fen);
    const ms = line.map((u) => c.move(parseUci(u)));
    return { chess: c, moves: ms };
  }, [puzzle.fen, line]);

  const ids = useMemo(() => idsForHistory(puzzle.fen, moves), [puzzle.fen, moves]);
  const legalMoves = useMemo(() => (status === 'playing' && !busy ? chess.moves({ verbose: true }) : []), [chess, status, busy]);
  const last = moves[moves.length - 1];

  /** Lances entre «» na notação escolhida (Cf3 / Nf3), sem as aspas. */
  const fmt = (s: string) => s.replace(/«(.+?)»/g, (_, san: string) => formatSan(san, settings.notation));

  function react(nextLine: string[]) {
    const c = new Chess(puzzle.fen);
    nextLine.slice(0, -1).forEach((u) => c.move(parseUci(u)));
    const m = c.move(parseUci(nextLine[nextLine.length - 1]));
    const fb = feedbackFor(m, detectEvents(c, m), settings, equipped);
    fx.push(fb.fx);
    pose.show(fb.pose);
    if (fb.callout) show(fb.callout.text, fb.callout.tone, 1400, fb.callout.avoid);
  }

  function finishSolved(finalLine: string[]) {
    setStatus('solved');
    sound.play('correct');
    setFeedback({ tone: 'good', coach: pickLine(coach.lines.correct), text: mistakes === 0 && !viewedSolution ? t('Resolvido de primeira!') : t('Resolvido!') });
    store.recordPuzzleAttempt({ puzzleId, date: Date.now(), solved: true, firstTry: mistakes === 0, usedHint: hintLevel > 0, viewedSolution });
    if (daily) {
      if (!viewedSolution) daily.onFinish({ solved: true, mistakes, hints: hintLevel });
      return;
    }
    if (viewedSolution) {
      setReward({ text: t('Sem recompensa nesta tentativa: a solução foi exibida antes.') });
      return;
    }
    economy
      .rewardPuzzle({ puzzleId, moves: finalLine })
      .then((r) => {
        store.setWallet(r.wallet);
        setReward({ text: r.granted ? t('{reason} — registrado no servidor.', { reason: tServer(r.reason) }) : tServer(r.reason), amount: r.granted });
        if (r.granted) sound.play('coin');
      })
      .catch((e: Error) => setReward({ text: t('Recompensa não registrada: {message}', { message: tServer(e.message) }), error: true }));
  }

  function attempt(uci: string) {
    const res = evaluateAttempt(puzzle, line, uci);
    if (!res.correct) {
      sound.play('wrong');
      setMistakes((n) => n + 1);
      const { from, to } = parseUci(uci);
      setWrongSquares([from, to]);
      timers.current.push(setTimeout(() => setWrongSquares([]), 900));
      setFeedback({ tone: 'bad', coach: pickLine(coach.lines.wrong), text: fmt(res.feedback), notes: res.autoNotes.map(fmt) });
      return;
    }
    const afterPlayer = [...line, uci];
    setLine(afterPlayer);
    react(afterPlayer);
    if (res.done) {
      finishSolved(afterPlayer);
      return;
    }
    setFeedback({ tone: 'good', coach: pickLine(coach.lines.correct), text: fmt(res.feedback) });
    if (res.reply) {
      setBusy(true);
      timers.current.push(
        setTimeout(() => {
          const withReply = [...afterPlayer, res.reply!];
          setLine(withReply);
          react(withReply);
          setBusy(false);
        }, 550),
      );
    }
  }

  function onMove(from: Square, to: Square) {
    const cands = legalMoves.filter((m) => m.from === from && m.to === to);
    if (cands.length === 0) return;
    if (cands.some((m) => m.promotion)) {
      if (settings.autoQueen) attempt(`${from}${to}q`);
      else setPromotion({ from, to });
      return;
    }
    attempt(`${from}${to}`);
  }

  function reset() {
    timers.current.forEach(clearTimeout);
    setLine([]);
    setStatus('playing');
    setFeedback(null);
    setBusy(false);
    setReward(null);
    fx.clear();
    pose.clear();
  }

  function showSolution() {
    reset();
    setViewedSolution(true);
    setStatus('solution');
    if (!viewedSolution) store.recordPuzzleAttempt({ puzzleId, date: Date.now(), solved: false, firstTry: false, usedHint: hintLevel > 0, viewedSolution: true });
    if (!viewedSolution) daily?.onFinish({ solved: false, mistakes, hints: hintLevel });
    setFeedback({ tone: 'info', text: t('Solução:'), notes: [fmt(puzzle.explanation)] });
    puzzle.solution.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => {
          const l = puzzle.solution.slice(0, i + 1);
          setLine(l);
          react(l);
        }, 500 + i * 900),
      );
    });
  }

  const hintSquare: Square | null = hintLevel >= 2 && status === 'playing' ? parseUci(puzzle.solution[line.length] ?? puzzle.solution[0]).from : null;
  const squareClass: Partial<Record<Square, string>> = {};
  wrongSquares.forEach((s) => (squareClass[s] = 'wrong'));
  if (hintSquare) squareClass[hintSquare] = 'hint';

  const { quota } = usePuzzleQuota();
  const solvedSet = new Set([...store.profile.puzzles.solved, ...(store.wallet?.solvedPuzzles ?? []), ...(status === 'solved' ? [puzzleId] : [])]);
  const next = nextPuzzle(puzzle, solvedSet);
  const track = getTrack(trackOf(puzzle));
  const checkSq = chess.inCheck() ? findKing(chess, chess.turn()) : null;

  return (
    <div className="game-layout puzzle-layout">
      <section className="board-col">
        <div className="puzzle-head">
          {daily ? (
            <span className="pc-theme pc-theme--daily">{t('Desafio diário ·')}{' '}{track?.title}</span>
          ) : (
            <button type="button" className="pc-theme pc-theme--link" onClick={() => navigate(`/treino/tema/${trackOf(puzzle)}`)}>
              {track?.title}
            </button>
          )}
          <h1>{daily ? daily.title : puzzle.title}</h1>
          <p className="goal">
            <span className={`color-dot ${startColor}`} aria-hidden="true" /> {puzzle.goal}
          </p>
        </div>
        <div className="board-wrap">
          <Board
            fen={chess.fen()}
            ids={ids}
            orientation={startColor}
            movable={status === 'playing' && !busy ? startColor : null}
            legalMoves={legalMoves}
            lastMove={last ? { from: last.from, to: last.to } : null}
            checkSquare={chess.isCheckmate() ? null : checkSq}
            onMove={onMove}
            moveStyle={equipped.moveFx}
            pieceSet={equipped.pieces}
            boardTheme={equipped.board}
            showLegal={settings.showLegalMoves}
            showCoords={settings.showCoordinates}
            squareClass={squareClass}
            pieceClass={pose.classes}
            label={t('Problema: {title}. {v} jogam.', { title: puzzle.title, v: COLOR_NAME_PT[startColor] })}
            overlay={
              <>
                <FxLayer items={fx.items} orientation={startColor} />
                <Callout callout={callout} orientation={startColor} />
              </>
            }
          />
        </div>
      </section>

      <aside className="side-panel">
        <div className={`status-card tone-${status === 'solved' ? 'win' : feedback?.tone === 'bad' ? 'check' : 'turn'}`} aria-live="polite">
          {status === 'solved' ? t('Problema resolvido!') : status === 'solution' ? t('Mostrando a solução') : busy ? t('O adversário responde…') : `${COLOR_NAME_PT[startColor]} jogam`}
        </div>

        {daily?.panel}

        {feedback && (
          <CoachBubble trainer={coach} text={feedback.coach ?? feedback.text} tone={feedback.tone}>
            {feedback.coach && <p className="coach-detail">{feedback.text}</p>}
            {feedback.notes && feedback.notes.length > 0 && (
              <div className="auto-notes">
                {feedback.tone === 'bad' && <span className="note-label">{t('Observação automática (checagem simples de regras, não é análise de motor):')}</span>}
                <ul>
                  {feedback.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </CoachBubble>
        )}

        {status === 'solved' && (
          <div className="feedback tone-info">
            <span className="note-label">{t('Explicação')}</span>
            <p>{fmt(puzzle.explanation)}</p>
            <p className="muted small">
              {t('Solução: {join}', { join: moves.map((m) => formatSan(m.san, settings.notation)).join(' ') })}
            </p>
          </div>
        )}

        {reward && (
          <div className={`reward-box ${reward.error ? 'status-error' : 'status-done'}`}>
            {reward.amount ? <Amount n={reward.amount} signed /> : null}
            <span>{reward.text}</span>
          </div>
        )}
        {!daily && viewedSolution && status !== 'solved' && <p className="muted small">{t('Ver a solução não gera recompensa, mas você pode tentar de novo.')}</p>}

        {hintLevel > 0 && status === 'playing' && (
          <div className="feedback tone-info">
            <span className="note-label">{t('Dica')}</span>
            <p>{fmt(puzzle.hint)}</p>
            {hintLevel >= 2 && <p className="muted small">{t('A peça destacada é a que deve se mover.')}</p>}
          </div>
        )}

        <div className="controls">
          <button type="button" className="btn" onClick={() => setHintLevel((h) => Math.min(2, h + 1))} disabled={status !== 'playing' || hintLevel >= 2}>
            💡 {hintLevel === 0 ? t('Dica') : t('Mais uma dica')}
          </button>
          <button type="button" className="btn" onClick={reset}>
            {t('↺ Tentar de novo')}
          </button>
          <button type="button" className="btn" onClick={showSolution} disabled={status === 'solution'}>
            {t('Ver solução')}
          </button>
          {daily ? null : next ? (
            <button type="button" className="btn primary" onClick={() => navigate(`/treino/${next.id}`)}>
              {t('Próximo →')}
            </button>
          ) : (
            <button type="button" className="btn primary" onClick={() => navigate('/treino')}>
              {t('Voltar ao treino')}
            </button>
          )}
        </div>
        {!daily && <p className="muted small">
          {t('Erros nesta tentativa: {mistakes} · Sequência atual: {streak}', { mistakes: mistakes, streak: store.profile.puzzles.streak })}
        </p>}
        {!daily && quota.limit !== null && (
          <p className="quota-line">
            {t('Problemas de hoje: {used} de {limit}', { used: quota.used, limit: quota.limit })}
            {quota.left === 0 ? t(' · os próximos liberam amanhã') : ''}
          </p>
        )}
      </aside>

      {promotion && (
        <PromotionDialog
          color={startColor}
          pieceSet={equipped.pieces}
          onCancel={() => setPromotion(null)}
          onPick={(p) => {
            attempt(`${promotion.from}${promotion.to}${p}`);
            setPromotion(null);
          }}
        />
      )}
    </div>
  );
}
