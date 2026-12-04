/**
 * Etapa 3 da tela inicial: a história contada pela rolagem. Uma área alta com
 * um palco preso na tela (position: sticky); conforme a página rola, o mesmo
 * tabuleiro (com as skins equipadas) passa por quatro atos: um lance de cada
 * vez, o treinador explicando um garfo, o problema do dia e a troca de skins.
 *
 * Desempenho: a rolagem só escreve `transform` na barra de progresso. O React
 * só re-renderiza quando o passo muda (poucas vezes por ato), nunca por quadro.
 * Sem animação (movimento reduzido), os atos aparecem empilhados, já no fim.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { idsForHistory } from '../../chess/pieceIds';
import { BUNDLES, getItem } from '../../shared/catalog';
import { navigate } from '../router';
import { t } from '../../i18n';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const OPENING = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'];
const FORK_FEN = 'r3k2r/pp3ppp/8/3N4/8/8/PPP2PPP/4K2R w Kk - 0 1';
const MATE_FEN = '3k1b1r/2p5/5p2/1r6/3P1p2/P7/1P2Q3/2K1R3 w - - 3 36';

interface Frame {
  fen: string;
  ids: ReturnType<typeof idsForHistory>;
  last: { from: Square; to: Square } | null;
  check: Square | null;
}

function play(start: string, sans: string[]): Frame[] {
  const c = new Chess(start);
  const moves: Move[] = [];
  const frames: Frame[] = [{ fen: start, ids: idsForHistory(start, []), last: null, check: null }];
  for (const san of sans) {
    moves.push(c.move(san));
    const m = moves[moves.length - 1];
    let check: Square | null = null;
    if (c.inCheck()) {
      const b = c.board().flat().find((p) => p && p.type === 'k' && p.color === c.turn());
      check = b?.square ?? null;
    }
    frames.push({ fen: c.fen(), ids: idsForHistory(start, moves), last: { from: m.from, to: m.to }, check });
  }
  return frames;
}

/** Pares peças + tabuleiro de cada pacote, para o ato das skins. */
function skinPairs(equipped: { pieces: string; board: string }) {
  const pairs = BUNDLES.map((b) => {
    const pieces = b.items.find((id) => id.startsWith('pieces.'));
    const board = b.items.find((id) => id.startsWith('board.'));
    return pieces && board ? { pieces, board, name: b.name.replace('Pacote ', '') } : null;
  }).filter((p): p is { pieces: string; board: string; name: string } => !!p);
  return [{ ...equipped, name: t('O seu') }, ...pairs.slice(0, 5)];
}

const ACTS = 4;

export function Story({ equipped, reduced }: { equipped: { pieces: string; board: string }; reduced: boolean }) {
  const wrap = useRef<HTMLElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState({ act: 0, step: 0 });

  const opening = useMemo(() => play(START, OPENING), []);
  const fork = useMemo(() => play(FORK_FEN, ['Nc7+']), []);
  const mate = useMemo(() => play(MATE_FEN, ['Qe8+']), []);
  const skins = useMemo(() => skinPairs(equipped), [equipped]);
  const steps = [opening.length, fork.length + 1, mate.length + 1, skins.length];

  useEffect(() => {
    const el = wrap.current;
    if (!el || reduced) return;
    let top = 0;
    let span = 1;
    let raf = 0;
    const measure = () => {
      top = el.getBoundingClientRect().top + scrollY;
      span = Math.max(1, el.offsetHeight - innerHeight);
      update();
    };
    const update = () => {
      raf = 0;
      const p = Math.max(0, Math.min(0.9999, (scrollY - top) / span));
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      const act = Math.floor(p * ACTS);
      const local = p * ACTS - act;
      // Cada ato reserva um respiro no fim, para o último passo ficar visível.
      const step = Math.min(steps[act] - 1, Math.floor((local / 0.8) * steps[act]));
      setPos((old) => (old.act === act && old.step === step ? old : { act, step }));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', measure);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', measure);
    };
  }, [reduced, steps.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const copy: { kicker: string; title: string; text: string }[] = [
    { kicker: t('Ato 1 · O lance'), title: t('Cada lance tem peso'), text: t('As peças deslizam, batem na casa e soam do jeito do seu pacote. Role e veja a partida andar.') },
    { kicker: t('Ato 2 · O treinador'), title: t('Ele explica o porquê'), text: t('Depois da partida, o treinador mostra o lance que decidiu o jogo e explica em palavras simples.') },
    { kicker: t('Ato 3 · O problema do dia'), title: t('Cinco minutos por dia'), text: t('Um problema novo todo dia, do mais fácil ao mais difícil, com dica e solução.') },
    { kicker: t('Ato 4 · Do seu jeito'), title: t('O tabuleiro é seu'), text: t('Troque peças, tabuleiro, sons e efeitos. Cada pacote muda a partida inteira.') },
  ];

  const scene = (act: number, step: number) => {
    let f: Frame;
    let skin: { pieces: string; board: string; name?: string } = equipped;
    let note: string | null = null;
    let badge: { square: Square; glyph: string; color: string; label: string } | null = null;
    if (act === 0) f = opening[step];
    else if (act === 1) {
      f = fork[Math.min(step, 1)];
      if (step >= 1) badge = { square: 'c7', glyph: '!', color: '#3fbf7f', label: t('Bom lance') };
      if (step >= 2) note = t('Garfo: o cavalo ataca o rei e a torre ao mesmo tempo. O rei sai e a torre cai.');
    } else if (act === 2) {
      f = mate[Math.min(step, 1)];
      note = step === 0 ? t('Brancas jogam e dão xeque-mate em 1.') : t('Dama em e8, protegida pela torre: xeque-mate.');
      if (step >= 1) badge = { square: 'e8', glyph: '#', color: '#f2b23c', label: t('Xeque-mate') };
    } else {
      f = opening[opening.length - 1];
      skin = skins[step];
      note = skin.name ?? null;
    }
    return (
      <div className="st-board" key={act}>
        <Board
          fen={f.fen}
          ids={f.ids}
          orientation="w"
          movable={null}
          legalMoves={[]}
          onMove={() => {}}
          lastMove={f.last}
          checkSquare={f.check}
          badge={badge}
          pieceSet={skin.pieces}
          boardTheme={skin.board}
          showLegal={false}
          showCoords={false}
          label={t('Tabuleiro decorativo')}
        />
        {note && (
          <p className={`st-note ${act === 3 ? 'st-note--skin' : ''}`} key={note}>
            {act === 3 && <span className="st-mono">{step === 0 ? t('Equipado') : note}</span>}
            {act === 3 ? `${getItem(skin.pieces)?.name ?? ''} · ${getItem(skin.board)?.name ?? ''}` : note}
          </p>
        )}
      </div>
    );
  };

  const cta = (
    <button type="button" className="btn big st-cta" onClick={() => navigate('/loja')}>
      {t('Abrir a loja')}
    </button>
  );

  if (reduced) {
    return (
      <section className="st st--static" aria-label={t('Como funciona')}>
        {copy.map((c, i) => (
          <div className="st-row" key={i}>
            <div className="st-copy">
              <p className="st-mono st-kicker">{c.kicker}</p>
              <h2 className="st-title">{c.title}</h2>
              <p className="st-text">{c.text}</p>
              {i === 3 && cta}
            </div>
            {scene(i, steps[i] - 1)}
          </div>
        ))}
      </section>
    );
  }

  return (
    <section ref={wrap} className="st" aria-label={t('Como funciona')} style={{ '--acts': ACTS } as CSSProperties}>
      <div className="st-pin">
        <div className="st-copy">
          <p className="st-mono st-count" aria-hidden="true">
            <span>{String(pos.act + 1).padStart(2, '0')}</span> / {String(ACTS).padStart(2, '0')}
          </p>
          <div className="st-slides">
            {copy.map((c, i) => (
              <div key={i} className={`st-slide ${i === pos.act ? 'is-on' : i < pos.act ? 'is-past' : ''}`} aria-hidden={i !== pos.act}>
                <p className="st-mono st-kicker">{c.kicker}</p>
                <h2 className="st-title">{c.title}</h2>
                <p className="st-text">{c.text}</p>
                {i === 3 && cta}
              </div>
            ))}
          </div>
          <span className="st-bar" aria-hidden="true">
            <span ref={bar} />
          </span>
        </div>
        {scene(pos.act, pos.step)}
      </div>
    </section>
  );
}
