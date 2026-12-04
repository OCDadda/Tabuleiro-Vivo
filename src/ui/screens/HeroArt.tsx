/**
 * Arte 3D do herói da tela inicial: o tabuleiro equipado inclinado no espaço,
 * peças gigantes flutuando em camadas de profundidade (as do fundo e da frente
 * desfocadas, como numa lente), halo de luz girando e parallax que segue o
 * mouse, o giroscópio do celular e a rolagem da página.
 *
 * Tudo é CSS 3D sobre as skins equipadas — nada de imagem pesada.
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
    const el = ref.current?.closest('.hm-hero') as HTMLElement | null;
    if (!el || reduced) return;
    // Alvo (para onde o ponteiro aponta) e valor atual, suavizado a cada quadro.
    const goal = { x: 0, y: 0, s: 0 };
    const cur = { x: 0, y: 0, s: 0 };
    let raf = 0;
    let visible = true;

    const tick = () => {
      raf = 0;
      cur.x += (goal.x - cur.x) * 0.08;
      cur.y += (goal.y - cur.y) * 0.08;
      cur.s += (goal.s - cur.s) * 0.15;
      el.style.setProperty('--px', cur.x.toFixed(4));
      el.style.setProperty('--py', cur.y.toFixed(4));
      el.style.setProperty('--sy', cur.s.toFixed(4));
      if (Math.abs(goal.x - cur.x) + Math.abs(goal.y - cur.y) + Math.abs(goal.s - cur.s) > 0.002) kick();
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      goal.x = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
      goal.y = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      kick();
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      goal.x = Math.max(-1, Math.min(1, e.gamma / 25));
      goal.y = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
      kick();
    };
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      goal.s = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
      kick();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });
    io.observe(el);
    addEventListener('pointermove', onPointer, { passive: true });
    addEventListener('deviceorientation', onTilt, { passive: true });
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener('pointermove', onPointer);
      removeEventListener('deviceorientation', onTilt);
      removeEventListener('scroll', onScroll);
      ['--px', '--py', '--sy'].forEach((v) => el.style.removeProperty(v));
    };
  }, [reduced]);

  return (
    <div ref={ref} className="hm-hero__art" aria-hidden="true">
      <span className="hm-bigword">VIVO</span>
      <div className="hm-stage">
        <div className="hm-halo" />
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
          style={{ '--x': `${x}%`, '--y': `${y}%`, '--size': `${size}%`, '--d': depth, '--blur': `${blur}px`, '--rot': `${rot}deg`, '--delay': `${delay}s`, '--i': i } as CSSProperties}
        >
          <div className="hm-floater__bob">
            <Piece type={type} color={color} set={pieceSet} />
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
