/**
 * Revisão da partida: o tabuleiro navegável lance a lance, a barra e o gráfico
 * da avaliação do Stockfish, a classificação de cada lance (brilhante, ótimo,
 * capivarada...), a precisão de cada lado e a explicação de cada lance.
 *
 * "Assistir com o treinador": a partida é repassada sozinha desde o começo e
 * para nos momentos-chave. Ali o treinador explica o que aconteceu, mostra a
 * melhor linha (ou o castigo do adversário) animada no tabuleiro e deixa o
 * jogador tentar achar o lance certo.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Board, squarePos } from './Board';
import { Avatar } from './common';
import { useGameReview } from '../../analysis/useGameReview';
import { CLASS_ORDER, evalLabel, whiteWin, type ReviewedMove } from '../../analysis/review';
import { MOVE_CLASS_INFO, classifyMove, isSacrifice, type MoveClass } from '../../analysis/classify';
import { explainMove, playLine } from '../../analysis/explain';
import { ENGINE_NAME, engine } from '../../analysis/engine';
import { formatSan } from '../../chess/core';
import { applyMoveToIds, idsForHistory } from '../../chess/pieceIds';
import { useStore } from '../../state/store';
import { sound } from '../../audio/sound';
import { useCoach } from '../screens/Training';

import { getLang, t } from '../../i18n';
interface Props {
  moves: Move[];
  startFen: string;
  orientation: Color;
  names: Record<Color, string>;
  result: string;
  onClose(): void;
}

/** Lances que valem um destaque (lista de momentos e paradas do treinador). */
const KEY: MoveClass[] = ['brilliant', 'great', 'blunder', 'mistake'];
const BAD: MoveClass[] = ['inaccuracy', 'mistake', 'blunder'];
const STEP_MS = 950;
const VAR_MS = 800;
const VAR_MAX = 6;

function moveSound(m: Move, fenAfter: string) {
  const c = new Chess(fenAfter);
  sound.play(c.isCheckmate() ? 'mate' : c.inCheck() ? 'check' : m.promotion ? 'promote' : m.flags.includes('k') || m.flags.includes('q') ? 'castle' : m.captured ? 'capture' : 'move');
}

function Arrow({ uci, o, tone }: { uci: string; o: Color; tone: 'best' | 'reply' }) {
  const a = squarePos(uci.slice(0, 2) as Square, o);
  const b = squarePos(uci.slice(2, 4) as Square, o);
  const x1 = a.x + 0.5;
  const y1 = a.y + 0.5;
  const x2 = b.x + 0.5;
  const y2 = b.y + 0.5;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const hx = x2 - ux * 0.3;
  const hy = y2 - uy * 0.3;
  return (
    <svg className={`review-arrow ${tone}`} viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
      <line x1={x1 + ux * 0.2} y1={y1 + uy * 0.2} x2={hx} y2={hy} />
      <polygon points={`${x2},${y2} ${hx - uy * 0.22},${hy + ux * 0.22} ${hx + uy * 0.22},${hy - ux * 0.22}`} />
    </svg>
  );
}

function EvalGraph({ evals, moves, ply, onPick }: { evals: number[]; moves: (ReviewedMove | null)[]; ply: number; onPick(p: number): void }) {
  const n = evals.length;
  if (n < 2) return null;
  const W = 600;
  const H = 110;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (cp: number) => H - (whiteWin(cp) / 100) * H;
  const pts = evals.map((e, i) => `${x(i).toFixed(1)},${y(e).toFixed(1)}`).join(' ');
  return (
    <svg
      className="eval-graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={t('Gráfico da avaliação ao longo da partida')}
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        onPick(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
      }}
    >
      <rect x="0" y="0" width={W} height={H} className="eg-black" />
      <polygon points={`0,${H} ${pts} ${W},${H}`} className="eg-white" />
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="eg-mid" />
      {moves.map((m) =>
        m && KEY.includes(m.cls) ? <circle key={m.ply} cx={x(m.ply)} cy={y(evals[m.ply])} r="4.5" fill={MOVE_CLASS_INFO[m.cls].color} className="eg-dot" /> : null,
      )}
      <line x1={x(ply)} y1="0" x2={x(ply)} y2={H} className="eg-cursor" />
    </svg>
  );
}

/** Uma variante sendo mostrada no tabuleiro: a melhor linha ou a resposta do adversário. */
interface Variation {
  kind: 'best' | 'reply';
  /** Lance da partida a partir do qual a variante sai. */
  base: number;
  line: string[];
  step: number;
}

interface Retry {
  ply: number;
  tried: Move | null;
  verdict: { ok: boolean; title: string; text: string } | null;
  checking: boolean;
}

export function GameReview({ moves, startFen, orientation: initialO, names, result, onClose }: Props) {
  const { settings, equipped } = useStore();
  const coach = useCoach();
  const { data, analyses, progress, done, failed, status } = useGameReview(moves, startFen);
  const [ply, setPly] = useState(moves.length);
  const [o, setO] = useState<Color>(initialO);
  const [touring, setTouring] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [variation, setVariation] = useState<Variation | null>(null);
  const [retry, setRetry] = useState<Retry | null>(null);
  const stoppedAt = useRef<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const san = (s: string) => formatSan(s, settings.notation);
  const moveNo = (p: number) => `${Math.ceil(p / 2)}${p % 2 ? '.' : '…'}`;

  const fens = useMemo(() => {
    const c = new Chess(startFen);
    return [c.fen(), ...moves.map((m) => (c.move(m), c.fen()))];
  }, [moves, startFen]);
  const idsAt = useMemo(() => {
    const out = [idsForHistory(startFen, [])];
    for (const m of moves) out.push(applyMoveToIds(out[out.length - 1], m));
    return out;
  }, [moves, startFen]);

  const clearExtras = () => {
    setVariation(null);
    setRetry(null);
  };
  const go = (p: number, withSound = false) => {
    clearExtras();
    const next = Math.max(0, Math.min(moves.length, p));
    if (withSound && next === ply + 1 && settings.sound) moveSound(moves[next - 1], fens[next]);
    setPly(next);
  };
  const stopTour = () => {
    setTouring(false);
    setPlaying(false);
  };
  const startTour = () => {
    clearExtras();
    stoppedAt.current = null;
    setPly(0);
    setTouring(true);
    setPlaying(true);
  };

  // A lista acompanha o lance atual (rola só a lista, nunca a página).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>('.rm.on');
    if (!list || !el) return;
    const top = el.offsetTop;
    if (top < list.scrollTop + 8 || top + el.offsetHeight > list.scrollTop + list.clientHeight - 8)
      list.scrollTo({ top: top - list.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' });
  }, [ply]);

  // ---------- Reprodução automática ----------
  useEffect(() => {
    if (!playing || variation || retry) return;
    const cur = ply > 0 ? data.moves[ply - 1] : null;
    // Momento-chave: para e deixa o treinador falar.
    if (touring && cur && KEY.includes(cur.cls) && stoppedAt.current !== ply) {
      stoppedAt.current = ply;
      setPlaying(false);
      return;
    }
    if (ply >= moves.length) {
      setPlaying(false);
      return;
    }
    // Espera a análise do próximo lance, se ainda não chegou.
    if (touring && !data.moves[ply] && !done && !failed) return;
    const tt = setTimeout(() => go(ply + 1, true), ply === 0 ? 700 : STEP_MS);
    return () => clearTimeout(tt);
  }, [playing, ply, data, done, failed, variation, retry, touring]); // eslint-disable-line

  // ---------- Variante animada ----------
  const varMoves = useMemo(() => {
    if (!variation) return [];
    const from = variation.kind === 'best' ? fens[variation.base - 1] : fens[variation.base];
    return playLine(from, variation.line, VAR_MAX);
  }, [variation, fens]);
  useEffect(() => {
    if (!variation || variation.step >= varMoves.length) return;
    const tt = setTimeout(
      () => {
        const m = varMoves[variation.step];
        if (settings.sound) moveSound(m, m.after);
        setVariation((v) => (v ? { ...v, step: v.step + 1 } : v));
      },
      variation.step === 0 ? 900 : VAR_MS,
    );
    return () => clearTimeout(tt);
  }, [variation, varMoves, settings.sound]);

  const showLine = (kind: 'best' | 'reply', line: string[]) => {
    setRetry(null);
    setPlaying(false);
    setVariation({ kind, base: ply, line, step: 0 });
  };

  // ---------- Teclado ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') go(ply - 1);
      else if (e.key === 'ArrowRight') go(ply + 1, true);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(moves.length);
      else if (e.key === ' ') setPlaying((p) => !p);
      else if (e.key === 'Escape') {
        if (variation || retry) clearExtras();
        else if (touring) stopTour();
        else onClose();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ply, moves.length, variation, retry, touring]); // eslint-disable-line

  // ---------- Lance atual e explicação ----------
  const current = ply > 0 ? data.moves[ply - 1] : null;
  const played = ply > 0 ? moves[ply - 1] : null;
  const info = current ? MOVE_CLASS_INFO[current.cls] : null;
  const explanation = useMemo(() => {
    if (!current || !played) return null;
    const after = new Chess(fens[ply]);
    return explainMove({
      fenBefore: fens[ply - 1],
      move: played,
      cls: current.cls,
      before: analyses[ply - 1],
      after: analyses[ply],
      afterState: after.isCheckmate() ? 'checkmate' : after.isDraw() || after.isStalemate() ? 'draw' : null,
      evalBefore: data.evals[ply - 1],
      evalAfter: data.evals[ply],
      fmt: (x) => san(x).replace(/-/g, '\u2011'),
    });
  }, [current, played, ply, fens, analyses, data.evals, getLang()]); // eslint-disable-line
  const isBad = !!current && BAD.includes(current.cls);

  // ---------- Tentar de novo ----------
  const retryFen = retry ? fens[retry.ply - 1] : null;
  const retryLegal = useMemo(() => (retryFen && !retry?.tried ? new Chess(retryFen).moves({ verbose: true }) : []), [retryFen, retry?.tried]);
  async function tryMove(from: Square, to: Square) {
    if (!retry || !retryFen) return;
    const c = new Chess(retryFen);
    let m: Move;
    try {
      m = c.move({ from, to, promotion: 'q' });
    } catch {
      return;
    }
    if (settings.sound) moveSound(m, m.after);
    const before = analyses[retry.ply - 1];
    setRetry({ ...retry, tried: m, checking: true, verdict: null });
    let verdict: Retry['verdict'];
    if (before?.lines[0]?.move === m.lan) {
      verdict = { ok: true, title: t('Isso! Esse é o melhor lance.'), text: t('Exatamente o que o motor jogaria.') };
    } else {
      const state = c.isCheckmate() ? 'checkmate' : c.isDraw() ? 'draw' : null;
      const a = state ? null : await engine.analyze(c.fen());
      const cls = before ? classifyMove(m.lan, before, a, isSacrifice(new Chess(retryFen), m), state) : null;
      if (!cls) verdict = { ok: false, title: t('Não consegui avaliar esse lance.'), text: t('Tente outro.') };
      else if (['brilliant', 'great', 'best', 'excellent'].includes(cls.cls)) verdict = { ok: true, title: t('Boa! {name}.', { name: MOVE_CLASS_INFO[cls.cls].name }), text: t('Também resolve a posição.') };
      else {
        const ex = explainMove({ fenBefore: retryFen, move: m, cls: cls.cls, before, after: a, afterState: state, evalBefore: 0, evalAfter: 0, fmt: san });
        verdict = { ok: false, title: t('{san} seria {toLowerCase}.', { san: san(m.san), toLowerCase: MOVE_CLASS_INFO[cls.cls].name.toLowerCase() }), text: ex.text.split('. ')[0].replace(/\.$/, '') + '.' };
      }
    }
    if (settings.sound) sound.play(verdict.ok ? 'correct' : 'wrong');
    setRetry((r) => (r && r.tried === m ? { ...r, checking: false, verdict } : r));
  }

  // ---------- O que o tabuleiro mostra ----------
  let boardFen = fens[ply];
  let boardIds = idsAt[ply];
  let last: { from: Square; to: Square } | null = played ? { from: played.from, to: played.to } : null;
  let overlay: React.ReactNode = null;
  let badge = current && played && info ? { square: played.to, glyph: info.glyph, color: info.color, label: info.name } : null;
  let evalNow = data.evals[ply] ?? 0;
  if (variation) {
    const base = variation.kind === 'best' ? variation.base - 1 : variation.base;
    boardFen = fens[base];
    boardIds = idsAt[base];
    last = base > 0 ? { from: moves[base - 1].from, to: moves[base - 1].to } : null;
    for (const m of varMoves.slice(0, variation.step)) {
      boardIds = applyMoveToIds(boardIds, m);
      boardFen = m.after;
      last = { from: m.from, to: m.to };
    }
    badge = null;
    evalNow = data.evals[base] ?? 0;
    const next = varMoves[variation.step];
    if (next) overlay = <Arrow uci={next.lan} o={o} tone={variation.kind} />;
  } else if (retry && retryFen) {
    boardFen = retry.tried ? retry.tried.after : retryFen;
    boardIds = retry.tried ? applyMoveToIds(idsAt[retry.ply - 1], retry.tried) : idsAt[retry.ply - 1];
    last = retry.tried ? { from: retry.tried.from, to: retry.tried.to } : null;
    badge = null;
    evalNow = data.evals[retry.ply - 1] ?? 0;
  }
  const whitePct = whiteWin(evalNow);
  const keyMoments = data.moves.filter((m): m is ReviewedMove => !!m && KEY.includes(m.cls));
  const atEnd = ply === moves.length;
  const tourOver = touring && atEnd && !playing && !variation && !retry;

  // ---------- Fala do treinador ----------
  function coachCard() {
    if (!touring && ply === 0)
      return <p className="rc-coach__text muted">{t('Posição inicial. Aperte ▶ para repassar a partida, use as setas ou clique num lance.')}</p>;
    if (touring && ply === 0)
      return (
        <p className="rc-coach__text">
          {t('Vamos rever a partida juntos! Eu vou passando os lances e paro nos')}{' '}<strong>{t('momentos importantes')}</strong>{' '}{t('para explicar o que aconteceu.')}
        </p>
      );
    if (tourOver) {
      const errs = (c: Color) => data.counts[c].blunder + data.counts[c].mistake;
      return (
        <>
          <strong className="rc-coach__title">{t('Fim da revisão!')}</strong>
          <p className="rc-coach__text">
            {t('Precisão: {w}', { w: names.w })}{' '}{data.accuracy.w === null ? '—' : `${Math.round(data.accuracy.w)}%`}, {names.b} {data.accuracy.b === null ? '—' : `${Math.round(data.accuracy.b)}%`}.{' '}
            {errs('w') + errs('b') === 0 ? t('Uma partida limpa, sem erros graves.') : t('Foram {v} erros graves no total: vale a pena rever os momentos-chave abaixo.', { v: errs('w') + errs('b') })}
          </p>
          <div className="rc-coach__actions">
            <button type="button" className="btn primary" onClick={startTour}>
              {t('↺ Assistir de novo')}
            </button>
            <button type="button" className="btn" onClick={stopTour}>
              {t('Fechar o treinador')}
            </button>
          </div>
        </>
      );
    }
    if (!current || !played || !info || !explanation) return <p className="rc-coach__text muted">{t('Analisando este lance…')}</p>;

    if (retry) {
      return (
        <>
          <strong className="rc-coach__title">{t('Sua vez: ache um lance melhor que')}{' '}{san(played.san)}</strong>
          {!retry.tried && <p className="rc-coach__text muted">{played.color === 'w' ? t('Mova uma peça das Brancas no tabuleiro.') : t('Mova uma peça das Pretas no tabuleiro.')}</p>}
          {retry.checking && <p className="rc-coach__text muted">{t('Conferindo com o {ENGINE_NAME}…', { ENGINE_NAME: ENGINE_NAME })}</p>}
          {retry.verdict && (
            <p className={`rc-coach__text verdict ${retry.verdict.ok ? 'ok' : 'no'}`}>
              <strong>{retry.verdict.title}</strong> {retry.verdict.text}
            </p>
          )}
          <div className="rc-coach__actions">
            {retry.verdict && !retry.verdict.ok && (
              <button type="button" className="btn primary" onClick={() => setRetry({ ply: retry.ply, tried: null, verdict: null, checking: false })}>
                {t('Tentar outra vez')}
              </button>
            )}
            {!retry.verdict?.ok && (
              <button type="button" className="btn" onClick={() => showLine('best', explanation.bestLine)}>
                {t('Mostrar a resposta')}
              </button>
            )}
            {(retry.verdict?.ok || !touring) && (
              <button type="button" className={`btn ${retry.verdict?.ok ? 'primary' : ''}`} onClick={() => (touring ? (setRetry(null), setPlaying(true)) : setRetry(null))}>
                {touring ? t('Continuar ▶') : t('Voltar')}
              </button>
            )}
          </div>
        </>
      );
    }

    const varLine = variation ? varMoves : [];
    return (
      <>
        <div className="rc-coach__head">
          <span className="rs-glyph big" style={{ background: info.color }}>
            {info.glyph}
          </span>
          <div>
            <strong className="rc-coach__title">
              {moveNo(ply)} {san(played.san)} · {explanation.headline}
            </strong>
            <span className="muted small">{info.name}</span>
          </div>
        </div>
        <p className="rc-coach__text">{explanation.text}</p>
        {variation && (
          <p className="rc-coach__line" aria-live="polite">
            <span className="muted small">{variation.kind === 'best' ? t('Melhor linha:') : t('A resposta do adversário:')}</span>{' '}
            {varLine.map((m, i) => (
              <span key={i} className={`vl-move ${i < variation.step ? 'done' : ''} ${i === variation.step - 1 ? 'now' : ''}`}>
                {san(m.san)}
              </span>
            ))}
          </p>
        )}
        <div className="rc-coach__actions">
          {variation ? (
            <>
              <button type="button" className="btn" onClick={() => setVariation({ ...variation, step: 0 })}>
                {t('↺ Repetir')}
              </button>
              <button type="button" className="btn" onClick={() => setVariation(null)}>
                {t('Voltar à partida')}
              </button>
            </>
          ) : (
            <>
              {current.bestUci && explanation.bestLine.length > 0 && (
                <button type="button" className="btn" onClick={() => showLine('best', explanation.bestLine)}>
                  {t('Mostrar o melhor')}
                </button>
              )}
              {isBad && explanation.replyLine.length > 0 && (
                <button type="button" className="btn" onClick={() => showLine('reply', explanation.replyLine)}>
                  {t('Ver a ameaça')}
                </button>
              )}
              {isBad && current.bestUci && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPlaying(false);
                    setVariation(null);
                    setRetry({ ply, tried: null, verdict: null, checking: false });
                  }}
                >
                  {t('Tentar de novo')}
                </button>
              )}
            </>
          )}
          {touring && !playing && !atEnd && (
            <button type="button" className="btn primary" onClick={() => (clearExtras(), setPlaying(true))}>
              {t('Continuar ▶')}
            </button>
          )}
        </div>
      </>
    );
  }

  const tone = tourOver ? 'good' : retry?.verdict ? (retry.verdict.ok ? 'good' : 'bad') : explanation?.tone ?? 'info';

  return (
    <div className="review">
      <header className="review-head">
        <button type="button" className="link" onClick={onClose}>
          {t('← Voltar à partida')}
        </button>
        <h1>{t('Revisão da partida')}</h1>
        <span className="review-result">{result}</span>
      </header>

      <div className="review-layout">
        <section className="review-board-col" aria-label={t('Tabuleiro da revisão')}>
          <div className="review-board-row">
            <div className={`eval-bar ${o === 'b' ? 'flip' : ''}`} aria-label={t('Avaliação {evalLabel}', { evalLabel: evalLabel(evalNow) })} role="img">
              <span className="eval-bar__white" style={{ height: `${whitePct}%` }} />
              <span className={`eval-bar__label ${evalNow >= 0 ? 'w' : 'b'}`}>{evalLabel(evalNow)}</span>
            </div>
            <div className={`board-wrap ${variation ? `in-variation ${variation.kind}` : ''} ${retry ? 'in-retry' : ''}`}>
              <Board
                fen={boardFen}
                orientation={o}
                movable={retry && !retry.tried ? played!.color : null}
                legalMoves={retryLegal}
                lastMove={last}
                onMove={(from, to) => void tryMove(from, to)}
                pieceSet={equipped.pieces}
                boardTheme={equipped.board}
                showLegal={settings.showLegalMoves}
                showCoords={settings.showCoordinates}
                badge={badge}
                ids={boardIds}
                label={t('Revisão da partida')}
                overlay={overlay}
              />
              {variation && <span className={`variation-tag ${variation.kind}`}>{variation.kind === 'best' ? t('Melhor linha') : t('Ameaça')}</span>}
            </div>
          </div>
          <div className="review-nav">
            <button type="button" className="btn" onClick={() => go(0)} aria-label={t('Início')} disabled={ply === 0}>
              ⏮
            </button>
            <button type="button" className="btn" onClick={() => go(ply - 1)} aria-label={t('Lance anterior')} disabled={ply === 0}>
              ◀
            </button>
            <button
              type="button"
              className={`btn play ${playing ? 'on' : ''}`}
              onClick={() => {
                if (playing) setPlaying(false);
                else {
                  clearExtras();
                  if (atEnd) setPly(0);
                  setPlaying(true);
                }
              }}
              aria-label={playing ? t('Pausar') : t('Reproduzir')}
            >
              {playing ? '❚❚' : '▶'}
            </button>
            <button type="button" className="btn" onClick={() => go(ply + 1, true)} aria-label={t('Próximo lance')} disabled={atEnd}>
              ▶|
            </button>
            <button type="button" className="btn" onClick={() => go(moves.length)} aria-label={t('Fim')} disabled={atEnd}>
              ⏭
            </button>
            <button type="button" className="btn" onClick={() => setO(o === 'w' ? 'b' : 'w')} aria-label={t('Girar o tabuleiro')}>
              ⇅
            </button>
            <span className="review-nav__pos">{ply === 0 ? t('Início') : `${moveNo(ply)} ${san(moves[ply - 1].san)}`}</span>
          </div>
        </section>

        <aside className="review-side">
          {!done && !failed && (
            <div className="review-progress" role="status">
              <span>{status === 'loading' ? t('Carregando o {ENGINE_NAME}…', { ENGINE_NAME: ENGINE_NAME }) : t('Analisando a partida com o {ENGINE_NAME}…', { ENGINE_NAME: ENGINE_NAME })}</span>
              <span className="track-bar">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </span>
            </div>
          )}
          {failed && <div className="notice warn">{t('O {ENGINE_NAME} não está disponível neste navegador. A revisão precisa dele.', { ENGINE_NAME: ENGINE_NAME })}</div>}

          {!touring && (
            <button type="button" className="tour-cta" onClick={startTour} disabled={failed}>
              <span className="tour-cta__avatar">
                <Avatar avatarId={coach.avatarItemId} frameId="frame.simples" size={46} />
                <span className="tour-cta__play" aria-hidden="true">
                  ▶
                </span>
              </span>
              <span>
                <strong>{t('Assistir com')}{' '}{coach.name}</strong>
                <span className="muted small">{t('A partida desde o começo, com explicação dos momentos-chave.')}</span>
              </span>
            </button>
          )}

          <div className={`rc-coach tone-${tone} ${touring ? 'touring' : ''}`} style={info && !retry && !tourOver && ply > 0 ? ({ '--cls': info.color } as React.CSSProperties) : undefined}>
            {touring && (
              <div className="rc-coach__who">
                <Avatar avatarId={coach.avatarItemId} frameId="frame.simples" size={40} />
                <span className="rc-coach__name">
                  <strong>{coach.name}</strong> <span className="muted small">· {coach.title}</span>
                </span>
                <button type="button" className="link small" onClick={stopTour}>
                  {t('Sair')}
                </button>
              </div>
            )}
            {coachCard()}
            {touring && (
              <div className="tour-progress" aria-hidden="true">
                <span style={{ width: `${(ply / Math.max(1, moves.length)) * 100}%` }} />
                {keyMoments.map((m) => (
                  <i key={m.ply} style={{ left: `${(m.ply / Math.max(1, moves.length)) * 100}%`, background: MOVE_CLASS_INFO[m.cls].color }} />
                ))}
              </div>
            )}
          </div>

          <ol className="review-moves" ref={listRef} aria-label={t('Lances da partida')}>
            {Array.from({ length: Math.ceil(moves.length / 2) }, (_, r) => (
              <li key={r} className={r % 2 ? 'alt' : ''}>
                <span className="rm-n">{r + 1}.</span>
                {[2 * r, 2 * r + 1].map((i) => {
                  if (i >= moves.length) return <span key={i} />;
                  const rv = data.moves[i];
                  const ci = rv ? MOVE_CLASS_INFO[rv.cls] : null;
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`rm ${ply === i + 1 ? 'on' : ''} ${rv ? `cls-${rv.cls}` : ''}`}
                      style={ci && BAD.concat(KEY).includes(rv!.cls) ? ({ '--cls': ci.color } as React.CSSProperties) : undefined}
                      onClick={() => go(i + 1)}
                      aria-label={`${moveNo(i + 1)} ${san(moves[i].san)}${ci ? `, ${ci.name}` : ''}`}
                    >
                      {ci ? (
                        <span className="rm-icon" style={{ background: ci.color }} title={ci.name} aria-hidden="true">
                          {ci.glyph}
                        </span>
                      ) : (
                        <span className="rm-icon empty" aria-hidden="true" />
                      )}
                      <span className="rm-san">{san(moves[i].san)}</span>
                    </button>
                  );
                })}
              </li>
            ))}
          </ol>

          <EvalGraph evals={data.evals} moves={data.moves} ply={ply} onPick={(p) => go(p)} />

          {keyMoments.length > 0 && (
            <div className="key-moments">
              <span className="muted small">{t('Momentos-chave')}</span>
              <div className="km-list">
                {keyMoments.map((m) => (
                  <button key={m.ply} type="button" className={`km ${m.ply === ply ? 'on' : ''}`} onClick={() => go(m.ply)}>
                    <span className="rs-glyph" style={{ background: MOVE_CLASS_INFO[m.cls].color }}>
                      {MOVE_CLASS_INFO[m.cls].glyph}
                    </span>
                    {moveNo(m.ply)} {san(m.move.san)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="review-summary">
            {(['w', 'b'] as const).map((c) => (
              <div key={c} className="rs-col">
                <span className={`rs-name ${c}`}>
                  <span className={`color-dot ${c}`} aria-hidden="true" /> {names[c]}
                </span>
                <span className="rs-acc">{data.accuracy[c] === null ? '—' : `${Math.round(data.accuracy[c]!)}%`}</span>
                <span className="muted small">{t('precisão')}</span>
              </div>
            ))}
            <div className="rs-table" role="table" aria-label={t('Lances por classificação')}>
              {CLASS_ORDER.map((k) => (
                <div key={k} className="rs-row" role="row">
                  <span role="cell" className="rs-count">
                    {data.counts.w[k]}
                  </span>
                  <span role="cell" className="rs-label">
                    <span className="rs-glyph" style={{ background: MOVE_CLASS_INFO[k].color }}>
                      {MOVE_CLASS_INFO[k].glyph}
                    </span>
                    {MOVE_CLASS_INFO[k].name}
                  </span>
                  <span role="cell" className="rs-count">
                    {data.counts.b[k]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="muted small">{t('Análise do {ENGINE_NAME} no seu navegador, profundidade 12. Só depois da partida: nunca durante.', { ENGINE_NAME: ENGINE_NAME })}</p>
        </aside>
      </div>
    </div>
  );
}
