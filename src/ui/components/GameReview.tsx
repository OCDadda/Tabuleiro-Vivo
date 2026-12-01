/**
 * Revisão da partida: o tabuleiro navegável lance a lance, a barra e o gráfico
 * da avaliação do Stockfish, a classificação de cada lance (brilhante, ótimo,
 * capivarada...), a precisão de cada lado e o melhor lance onde houve erro.
 */
import { useEffect, useMemo, useState } from 'react';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Board, squarePos } from './Board';
import { useGameReview } from '../../analysis/useGameReview';
import { CLASS_ORDER, evalLabel, whiteWin, type ReviewedMove } from '../../analysis/review';
import { MOVE_CLASS_INFO, type MoveClass } from '../../analysis/classify';
import { ENGINE_NAME } from '../../analysis/engine';
import { formatSan } from '../../chess/core';
import { useStore } from '../../state/store';

interface Props {
  moves: Move[];
  startFen: string;
  orientation: Color;
  names: Record<Color, string>;
  result: string;
  onClose(): void;
}

/** Lances que valem um destaque na lista de momentos. */
const KEY: MoveClass[] = ['brilliant', 'great', 'blunder', 'mistake'];

function BestArrow({ uci, o }: { uci: string; o: Color }) {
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
    <svg className="review-arrow" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
      <line x1={x1} y1={y1} x2={hx} y2={hy} />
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
      aria-label="Gráfico da avaliação ao longo da partida"
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        onPick(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
      }}
    >
      <rect x="0" y="0" width={W} height={H} className="eg-black" />
      <polygon points={`0,${H} ${pts} ${W},${H}`} className="eg-white" />
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="eg-mid" />
      {moves.map((m) =>
        m && (m.cls === 'blunder' || m.cls === 'mistake' || m.cls === 'brilliant' || m.cls === 'great') ? (
          <circle key={m.ply} cx={x(m.ply)} cy={y(evals[m.ply])} r="4.5" fill={MOVE_CLASS_INFO[m.cls].color} className="eg-dot" />
        ) : null,
      )}
      <line x1={x(ply)} y1="0" x2={x(ply)} y2={H} className="eg-cursor" />
    </svg>
  );
}

export function GameReview({ moves, startFen, orientation: initialO, names, result, onClose }: Props) {
  const { settings, equipped } = useStore();
  const { data, progress, done, failed, status } = useGameReview(moves, startFen);
  const [ply, setPly] = useState(moves.length);
  const [showBest, setShowBest] = useState(false);
  const [o, setO] = useState<Color>(initialO);
  const san = (s: string) => formatSan(s, settings.notation);

  const fens = useMemo(() => {
    const c = new Chess(startFen);
    return [c.fen(), ...moves.map((m) => (c.move(m), c.fen()))];
  }, [moves, startFen]);

  const go = (p: number) => {
    setShowBest(false);
    setPly(Math.max(0, Math.min(moves.length, p)));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') go(ply - 1);
      else if (e.key === 'ArrowRight') go(ply + 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(moves.length);
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ply, moves.length]); // eslint-disable-line

  const current = ply > 0 ? data.moves[ply - 1] : null;
  const played = ply > 0 ? moves[ply - 1] : null;
  const info = current ? MOVE_CLASS_INFO[current.cls] : null;
  // "Ver melhor lance" mostra a posição de antes do lance, com a seta do motor.
  const viewing = showBest && current?.bestUci ? ply - 1 : ply;
  const evalNow = data.evals[viewing] ?? 0;
  const whitePct = whiteWin(evalNow);
  const last = viewing > 0 ? moves[viewing - 1] : null;
  const badge =
    !showBest && current && played ? { square: played.to, glyph: info!.glyph, color: info!.color, label: info!.name } : null;

  const keyMoments = data.moves.filter((m): m is ReviewedMove => !!m && KEY.includes(m.cls));
  const moveNo = (p: number) => `${Math.ceil(p / 2)}${p % 2 ? '.' : '…'}`;

  return (
    <div className="review">
      <header className="review-head">
        <button type="button" className="link" onClick={onClose}>
          ← Voltar à partida
        </button>
        <h1>Revisão da partida</h1>
        <span className="review-result">{result}</span>
      </header>

      <div className="review-layout">
        <section className="review-board-col" aria-label="Tabuleiro da revisão">
          <div className="review-board-row">
            <div className={`eval-bar ${o === 'b' ? 'flip' : ''}`} aria-label={`Avaliação ${evalLabel(evalNow)}`} role="img">
              <span className="eval-bar__white" style={{ height: `${whitePct}%` }} />
              <span className={`eval-bar__label ${evalNow >= 0 ? 'w' : 'b'}`}>{evalLabel(evalNow)}</span>
            </div>
            <div className="board-wrap">
              <Board
                fen={fens[viewing]}
                orientation={o}
                movable={null}
                legalMoves={[]}
                lastMove={last ? { from: last.from, to: last.to } : null}
                onMove={() => {}}
                pieceSet={equipped.pieces}
                boardTheme={equipped.board}
                showLegal={false}
                showCoords={settings.showCoordinates}
                badge={badge}
                label="Revisão da partida"
                overlay={showBest && current?.bestUci ? <BestArrow uci={current.bestUci} o={o} /> : null}
              />
            </div>
          </div>
          <div className="review-nav">
            <button type="button" className="btn" onClick={() => go(0)} aria-label="Início" disabled={ply === 0}>
              ⏮
            </button>
            <button type="button" className="btn" onClick={() => go(ply - 1)} aria-label="Lance anterior" disabled={ply === 0}>
              ◀
            </button>
            <span className="review-nav__pos">
              {ply === 0 ? 'Início' : `${moveNo(ply)} ${san(moves[ply - 1].san)}`}
            </span>
            <button type="button" className="btn" onClick={() => go(ply + 1)} aria-label="Próximo lance" disabled={ply === moves.length}>
              ▶
            </button>
            <button type="button" className="btn" onClick={() => go(moves.length)} aria-label="Fim" disabled={ply === moves.length}>
              ⏭
            </button>
            <button type="button" className="btn" onClick={() => setO(o === 'w' ? 'b' : 'w')} aria-label="Girar o tabuleiro">
              ⇅
            </button>
          </div>
        </section>

        <aside className="review-side">
          {!done && !failed && (
            <div className="review-progress" role="status">
              <span>{status === 'loading' ? `Carregando o ${ENGINE_NAME}…` : `Analisando a partida com o ${ENGINE_NAME}…`}</span>
              <span className="track-bar">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </span>
            </div>
          )}
          {failed && <div className="notice warn">O {ENGINE_NAME} não está disponível neste navegador. A revisão precisa dele.</div>}

          <div className="review-summary">
            {(['w', 'b'] as const).map((c) => (
              <div key={c} className="rs-col">
                <span className={`rs-name ${c}`}>
                  <span className={`color-dot ${c}`} aria-hidden="true" /> {names[c]}
                </span>
                <span className="rs-acc">{data.accuracy[c] === null ? '—' : `${Math.round(data.accuracy[c]!)}%`}</span>
                <span className="muted small">precisão</span>
              </div>
            ))}
            <div className="rs-table" role="table" aria-label="Lances por classificação">
              {CLASS_ORDER.map((k) => (
                <div key={k} className="rs-row" role="row">
                  <span role="cell" className="rs-count">{data.counts.w[k]}</span>
                  <span role="cell" className="rs-label">
                    <span className="rs-glyph" style={{ background: MOVE_CLASS_INFO[k].color }}>
                      {MOVE_CLASS_INFO[k].glyph}
                    </span>
                    {MOVE_CLASS_INFO[k].name}
                  </span>
                  <span role="cell" className="rs-count">{data.counts.b[k]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={`review-card ${info ? '' : 'is-start'}`} style={info ? ({ '--cls': info.color } as React.CSSProperties) : undefined}>
            {current && played && info ? (
              <>
                <div className="review-card__head">
                  <span className="rs-glyph big" style={{ background: info.color }}>
                    {info.glyph}
                  </span>
                  <div>
                    <strong>
                      {moveNo(ply)} {san(played.san)} — {info.name}
                    </strong>
                    <span className="muted small">{info.text}</span>
                  </div>
                </div>
                {current.bestSan && current.cls !== 'best' && (
                  <p className="review-card__best">
                    Melhor lance: <strong>{san(current.bestSan)}</strong>
                    <button type="button" className="btn small" onClick={() => setShowBest((v) => !v)}>
                      {showBest ? 'Ver o lance jogado' : 'Mostrar no tabuleiro'}
                    </button>
                  </p>
                )}
              </>
            ) : ply > 0 ? (
              <span className="muted">Analisando este lance…</span>
            ) : (
              <span className="muted">Posição inicial. Use ◀ ▶, as setas do teclado ou clique num lance.</span>
            )}
          </div>

          <EvalGraph evals={data.evals} moves={data.moves} ply={ply} onPick={go} />

          {keyMoments.length > 0 && (
            <div className="key-moments">
              <span className="muted small">Momentos-chave</span>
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

          <ol className="review-moves">
            {Array.from({ length: Math.ceil(moves.length / 2) }, (_, r) => (
              <li key={r}>
                <span className="rm-n">{r + 1}.</span>
                {[2 * r, 2 * r + 1].map((i) => {
                  if (i >= moves.length) return <span key={i} />;
                  const rv = data.moves[i];
                  const ci = rv ? MOVE_CLASS_INFO[rv.cls] : null;
                  return (
                    <button key={i} type="button" className={`rm ${ply === i + 1 ? 'on' : ''}`} onClick={() => go(i + 1)}>
                      {san(moves[i].san)}
                      {ci && (rv!.cls === 'brilliant' || rv!.cls === 'great' || rv!.cls === 'inaccuracy' || rv!.cls === 'mistake' || rv!.cls === 'blunder') && (
                        <span className="rm-glyph" style={{ color: ci.color }}>
                          {ci.glyph}
                        </span>
                      )}
                    </button>
                  );
                })}
              </li>
            ))}
          </ol>
          <p className="muted small">Análise do {ENGINE_NAME} no seu navegador, profundidade 12. Só depois da partida: nunca durante.</p>
        </aside>
      </div>
    </div>
  );
}

