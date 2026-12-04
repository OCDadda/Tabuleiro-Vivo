/**
 * Arte 3D do herói da tela inicial: o tabuleiro equipado inclinado no espaço,
 * peças gigantes flutuando em camadas de profundidade (as do fundo e da frente
 * desfocadas, como numa lente), halo de luz girando e parallax que segue o
 * mouse, o giroscópio do celular e a rolagem da página.
 *
 * Desempenho: o parallax escreve `transform` direto em cada camada (nada de
 * variáveis CSS no herói inteiro, que forçavam recalcular o estilo do tabuleiro
 * a cada quadro). Desfoques e sombras ficam em elementos que nunca se mexem por
 * dentro da camada — são rasterizados uma vez e a GPU só desloca. A suavização
 * usa o tempo real do quadro, então fica igual em telas de 60 Hz e 120 Hz.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { Board } from '../components/Board';
import { Piece } from '../pieces/Piece';
import { t } from '../../i18n';

const HERO_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 5';

/** [peça, cor, x %, y %, tamanho %, profundidade, desfoque px, giro °, atraso s] */
const FLOATS: [PieceSymbol, Color, number, number, number, number, number, number, number][] = [
  ['q', 'w', -5, 54, 30, 1.5, 0, -14, 0],
  ['n', 'b', 74, -2, 24, 0.8, 0, 12, -1.6],
  ['p', 'w', 14, 0, 10, 0.35, 3, 18, -3.1],
  ['b', 'w', 93, 30, 10, 0.4, 2.5, -20, -2.2],
  ['r', 'b', 84, 56, 19, 1.1, 0, 8, -0.8],
  ['k', 'b', 34, 80, 24, 2.2, 5, -10, -2.7],
];

export function HeroArt({ pieceSet, boardTheme, reduced }: { pieceSet: string; boardTheme: string; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const art = ref.current;
    const hero = art?.closest('.hm-hero') as HTMLElement | null;
    if (!art || !hero || reduced) return;
    const q = <T extends HTMLElement>(sel: string) => art.querySelector(sel) as T | null;
    const board = q('.hm-board');
    const halo = q('.hm-halo');
    const floor = q('.hm-floor');
    const word = q('.hm-bigword');
    const spot = hero.querySelector('.hm-spot') as HTMLElement | null;
    const floaters = [...art.querySelectorAll<HTMLElement>('.hm-floater')].map((el) => ({ el, d: Number(el.dataset.depth) || 1 }));

    // Alvo (para onde o ponteiro aponta) e valor atual, suavizado por tempo.
    const goal = { x: 0, y: 0, s: 0, mx: 0.5, my: 0.5 };
    const cur = { x: 0, y: 0, s: 0, mx: 0.5, my: 0.5 };
    let raf = 0;
    let last = 0;
    let visible = true;
    let heroH = hero.offsetHeight || 1;
    let heroTop = hero.getBoundingClientRect().top + scrollY;

    const apply = () => {
      const { x, y, s } = cur;
      if (board) board.style.transform = `translate(-50%, -50%) rotateX(${(54 - y * 8 - s * 18).toFixed(3)}deg) rotateZ(${(-32 + x * 10 + s * 22).toFixed(3)}deg) scale(${(1 + s * 0.12).toFixed(4)})`;
      if (halo) halo.style.transform = `translate3d(${(x * -10).toFixed(2)}px, ${(y * -8).toFixed(2)}px, 0)`;
      if (floor) floor.style.transform = `translate3d(${(x * 18).toFixed(2)}px, 0, 0) scale(${(1 - s * 0.3).toFixed(4)})`;
      if (word) word.style.transform = `translate3d(${(x * -14).toFixed(2)}px, ${(y * -10 + s * 60).toFixed(2)}px, 0)`;
      for (const f of floaters) {
        f.el.style.transform = `translate3d(${(x * f.d * 26).toFixed(2)}px, ${(y * f.d * 20 - s * f.d * 90).toFixed(2)}px, 0)`;
      }
      if (spot) spot.style.transform = `translate3d(${(cur.mx * hero.clientWidth).toFixed(1)}px, ${(cur.my * heroH).toFixed(1)}px, 0)`;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      // Suavização exponencial por tempo: mesma sensação a 60, 120 ou 144 Hz.
      const kp = 1 - Math.exp(-dt * 7);
      const ks = 1 - Math.exp(-dt * 16);
      cur.x += (goal.x - cur.x) * kp;
      cur.y += (goal.y - cur.y) * kp;
      cur.mx += (goal.mx - cur.mx) * kp;
      cur.my += (goal.my - cur.my) * kp;
      cur.s += (goal.s - cur.s) * ks;
      apply();
      const moving = Math.abs(goal.x - cur.x) + Math.abs(goal.y - cur.y) + Math.abs(goal.s - cur.s) + Math.abs(goal.mx - cur.mx) + Math.abs(goal.my - cur.my) > 0.0005;
      if (moving) kick();
      else last = 0;
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      goal.x = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
      goal.y = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      goal.mx = Math.max(0, Math.min(1, (e.clientX - hero.offsetLeft) / Math.max(1, hero.clientWidth)));
      goal.my = Math.max(0, Math.min(1, (e.clientY + scrollY - heroTop) / heroH));
      kick();
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      goal.x = Math.max(-1, Math.min(1, e.gamma / 25));
      goal.y = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
      kick();
    };
    // Rolagem sem ler layout: posição do herói medida só no resize.
    const onScroll = () => {
      goal.s = Math.max(0, Math.min(1, (scrollY - heroTop) / heroH));
      kick();
    };
    const measure = () => {
      heroH = hero.offsetHeight || 1;
      heroTop = hero.getBoundingClientRect().top + scrollY;
      onScroll();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });
    io.observe(hero);
    const ro = new ResizeObserver(measure);
    ro.observe(hero);
    addEventListener('pointermove', onPointer, { passive: true });
    addEventListener('deviceorientation', onTilt, { passive: true });
    addEventListener('scroll', onScroll, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      removeEventListener('pointermove', onPointer);
      removeEventListener('deviceorientation', onTilt);
      removeEventListener('scroll', onScroll);
      for (const el of [board, halo, floor, word, spot, ...floaters.map((f) => f.el)]) el?.style.removeProperty('transform');
    };
  }, [reduced]);

  return (
    <div ref={ref} className="hm-hero__art" aria-hidden="true">
      <span className="hm-bigword">VIVO</span>
      <div className="hm-stage">
        <div className="hm-halo">
          <div className="hm-halo__spin" />
        </div>
        <div className="hm-floor" />
        <div className="hm-board">
          <Board
            fen={HERO_FEN}
            orientation="w"
            movable={null}
            legalMoves={[]}
            onMove={() => {}}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            showLegal={false}
            showCoords={false}
            label={t('Tabuleiro decorativo')}
          />
          <div className="hm-board__sheen" />
        </div>
      </div>
      {FLOATS.map(([type, color, x, y, size, depth, blur, rot, delay], i) => (
        <div
          key={i}
          className={`hm-floater ${blur ? 'is-blurred' : ''}`}
          data-depth={depth}
          style={{ '--x': `${x}%`, '--y': `${y}%`, '--size': `${size}%`, '--blur': `${blur}px`, '--rot': `${rot}deg`, '--delay': `${delay}s`, '--i': i } as CSSProperties}
        >
          <div className="hm-floater__bob">
            <div className="hm-floater__piece">
              <Piece type={type} color={color} set={pieceSet} />
            </div>
          </div>
        </div>
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="hm-spark" style={{ '--i': i } as CSSProperties} />
      ))}
    </div>
  );
}

/** Título que entra palavra por palavra, subindo e saindo do desfoque. */
export function HeroTitle() {
  const parts: [string, boolean][] = [
    [t('Xadrez que'), false],
    [t('reage'), true],
    [t('a cada lance'), false],
  ];
  let i = 0;
  return (
    <h1 id="hm-title" className="hm-title">
      {parts.map(([text, em], pi) => {
        const words = text.split(' ').map((w, wi) => (
          <span key={wi} className="hm-word" style={{ '--w': i++ } as CSSProperties}>
            {w}
          </span>
        ));
        const spaced = words.flatMap((w, wi) => (wi ? [' ', w] : [w]));
        return (
          <span key={pi}>
            {pi > 0 && ' '}
            {em ? <em>{spaced}</em> : spaced}
          </span>
        );
      })}
    </h1>
  );
}
