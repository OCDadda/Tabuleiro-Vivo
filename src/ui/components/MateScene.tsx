/**
 * Cenas especiais de xeque-mate, opcionais e curtas (podem ser puladas):
 * - Dama: encosta a espada no pescoço do rei.
 * - Bispo: mira com a mini sniper, dispara e o rei tomba nocauteado.
 * - Cavalo: investe a galope com a lança e derruba o rei.
 * - Torre: acende o pavio do canhãozinho e uma bala de canhão derruba o rei.
 *
 * Estilo cartunesco e original: sem sangue nem ferimentos — o rei é uma peça
 * de xadrez que tomba, com estrelinhas de nocaute. Com movimento reduzido,
 * mostra só o quadro final (os estilos padrão são a pose final).
 */
import { useEffect, useRef } from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { renderPieceBody } from '../pieces/Piece';
import { WEAPONS } from './Weapons';
import type { TacticalEvent } from '../../chess/tactics';

import { t } from '../../i18n';
export type ScenePiece = 'q' | 'b' | 'n' | 'r';

export const SCENE_MS: Record<ScenePiece, number> = { q: 2600, b: 3000, n: 3000, r: 3000 };

const CAPTION: Record<ScenePiece, string> = {
  q: 'A Dama encerra a partida.',
  b: 'Na mira do Bispo.',
  n: 'A carga do Cavalo.',
  r: 'O canhão da Torre.',
};

/** Qual cena especial (se houver) corresponde a este lance. */
export function mateScenePiece(events: TacticalEvent[]): ScenePiece | null {
  const mate = events.find((e) => e.type === 'checkmate');
  if (!mate || mate.type !== 'checkmate') return null;
  const p = mate.matingPiece;
  return p === 'q' || p === 'b' || p === 'n' || p === 'r' ? p : null;
}

function Body({ type, color, set }: { type: PieceSymbol; color: Color; set: string }) {
  return <>{renderPieceBody(type, color, set)}</>;
}

/** Estrelinhas de nocaute girando. */
function KoStars({ x, y }: { x: number; y: number }) {
  const star = 'M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z';
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ms-stars">
        <path d={star} fill="#ffd36b" transform="translate(18 0)" />
        <path d={star} fill="#fff2c2" transform="translate(-9 -8) scale(0.8)" />
        <path d={star} fill="#ffd36b" transform="translate(-9 9) scale(0.7)" />
      </g>
    </g>
  );
}

function Burst({ x, y, className }: { x: number; y: number; className: string }) {
  // Posição no grupo externo; a animação (escala) no interno — CSS transform
  // substituiria o atributo transform se ficassem no mesmo elemento.
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={className}>
      <path
        d="M0 -22 L6 -8 L21 -12 L11 -1 L22 9 L7 7 L3 21 L-4 8 L-18 15 L-10 2 L-22 -6 L-7 -7 Z"
        fill="#fff2c2"
        stroke="#f2b45c"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      </g>
    </g>
  );
}

function QueenScene({ winner, loser, set }: { winner: Color; loser: Color; set: string }) {
  return (
    <>
      <g className="qs-king">
        <g transform="translate(222 44) scale(1.55)">
          <g className="qs-king-body">
            <Body type="k" color={loser} set={set} />
          </g>
        </g>
      </g>
      <g className="qs-queen">
        <g transform="translate(78 44) scale(1.55)">
          <Body type="q" color={winner} set={set} />
        </g>
      </g>
      <g className="qs-sword" transform="translate(196 128)">
        <g className="qs-sword-inner">
          <path d="M0 -4 L66 -1.6 L74 0 L66 1.6 L0 4 Z" fill="url(#qs-blade)" stroke="#5a6070" strokeWidth="1.2" />
          <rect x="-5" y="-12" width="5" height="24" rx="2" fill="#f2b45c" stroke="#7a4a12" strokeWidth="1.2" />
          <rect x="-20" y="-3" width="15" height="6" rx="3" fill="#7a4a12" />
          <circle cx="-22" cy="0" r="4" fill="#f2b45c" />
        </g>
      </g>
      <g className="qs-glint" transform="translate(270 128)">
        <path d="M0 -9 L2 -2 L9 0 L2 2 L0 9 L-2 2 L-9 0 L-2 -2 Z" fill="#fff6dd" />
      </g>
    </>
  );
}

/** Bispo: mira, laser, disparo (rastro de luz) e o rei tomba. */
function BishopScene({ winner, loser, set }: { winner: Color; loser: Color; set: string }) {
  const Sniper = WEAPONS.b!.draw;
  // Empunhadura em (95,145), girada -11,6° para mirar na cabeça do rei (270,109).
  const muzzle = { x: 186, y: 126 };
  const target = { x: 270, y: 109 };
  return (
    <>
      <g className="ms-king-fall">
        <g transform="translate(205 70) scale(1.3)">
          <Body type="k" color={loser} set={set} />
        </g>
      </g>
      <g className="ms-shooter">
        <g transform="translate(10 70) scale(1.3)">
          <Body type="b" color={winner} set={set} />
        </g>
        <g transform="translate(95 145) rotate(-11.6) scale(110)">
          <g className="ms-raise">
            <Sniper />
          </g>
        </g>
      </g>
      <g className="ms-laser">
        <line x1={muzzle.x} y1={muzzle.y} x2={target.x} y2={target.y} stroke="#ff4d5e" strokeWidth="1.6" strokeDasharray="5 4" />
        <circle cx={target.x} cy={target.y} r="5" fill="rgba(255,77,94,.35)" stroke="#ff4d5e" strokeWidth="1.5" />
      </g>
      <line className="ms-tracer" x1={muzzle.x} y1={muzzle.y} x2={target.x} y2={target.y} stroke="#fff2c2" strokeWidth="4" strokeLinecap="round" />
      <Burst x={muzzle.x + 4} y={muzzle.y - 1} className="ms-flash" />
      <Burst x={target.x} y={target.y} className="ms-impact" />
      <KoStars x={352} y={132} />
    </>
  );
}

/** Cavalo: carga a galope, a lança acerta e o rei voa e cai. */
function KnightScene({ winner, loser, set }: { winner: Color; loser: Color; set: string }) {
  const Lance = WEAPONS.n!.draw;
  return (
    <>
      <g className="ms-king-fly">
        <g transform="translate(185 70) scale(1.3)">
          <Body type="k" color={loser} set={set} />
        </g>
      </g>
      <g className="ms-charge">
        <g className="ms-dust">
          <circle cx="40" cy="185" r="9" fill="rgba(220,210,190,.5)" />
          <circle cx="24" cy="180" r="6" fill="rgba(220,210,190,.4)" />
        </g>
        <g className="ms-gallop">
          <g transform="translate(60 70) scale(1.3)">
            <Body type="n" color={winner} set={set} />
          </g>
          <g transform="translate(132 142) scale(80)">
            <Lance />
          </g>
        </g>
      </g>
      <Burst x={230} y={142} className="ms-impact ms-impact-n" />
      <KoStars x={324} y={140} />
    </>
  );
}

/** Torre: pavio aceso, disparo com fumaça e a bala de canhão derruba o rei. */
function RookScene({ winner, loser, set }: { winner: Color; loser: Color; set: string }) {
  const Cannon = WEAPONS.r!.draw;
  // Empunhadura em (115,165), girada -19,9° para mirar na cabeça do rei (270,109).
  const muzzle = { x: 186, y: 139 };
  return (
    <>
      <g className="ms-king-fall">
        <g transform="translate(205 70) scale(1.3)">
          <Body type="k" color={loser} set={set} />
        </g>
      </g>
      <g className="ms-shooter">
        <g transform="translate(10 70) scale(1.3)">
          <Body type="r" color={winner} set={set} />
        </g>
        <g transform="translate(115 165) rotate(-19.9) scale(120)">
          <g className="ms-raise ms-recoil">
            <Cannon />
          </g>
        </g>
      </g>
      <g transform={`translate(${muzzle.x} ${muzzle.y})`}>
        <g className="ms-ball">
          <circle r="6.5" fill="#2c3042" stroke="#11131c" strokeWidth="1.5" />
          <circle cx="-2" cy="-2" r="1.8" fill="#8a90a8" />
        </g>
      </g>
      <g transform={`translate(${muzzle.x + 6} ${muzzle.y - 4})`}>
        <g className="ms-smoke">
          <circle r="10" fill="rgba(210,214,226,.85)" />
          <circle cx="10" cy="-8" r="8" fill="rgba(210,214,226,.7)" />
          <circle cx="-6" cy="-12" r="7" fill="rgba(210,214,226,.6)" />
        </g>
      </g>
      <Burst x={muzzle.x + 6} y={muzzle.y - 2} className="ms-flash" />
      <Burst x={270} y={109} className="ms-impact" />
      <KoStars x={352} y={132} />
    </>
  );
}

export function MateScene({
  piece,
  winner,
  pieceSet,
  onDone,
  reduced,
}: {
  piece: ScenePiece;
  winner: Color;
  pieceSet: string;
  onDone(): void;
  reduced: boolean;
}) {
  // Ref evita reiniciar o temporizador quando o componente pai re-renderiza.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const tt = setTimeout(() => done.current(), reduced ? 1600 : SCENE_MS[piece]);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && done.current();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(tt);
      window.removeEventListener('keydown', onKey);
    };
  }, [reduced, piece]);

  const loser: Color = winner === 'w' ? 'b' : 'w';
  const props = { winner, loser, set: pieceSet };
  return (
    <div className={`queen-scene mate-scene scene-${piece}`} role="dialog" aria-label={t('Cena de xeque-mate: {v}', { v: t(CAPTION[piece]) })} onClick={onDone}>
      <svg viewBox="0 0 400 240" className="qs-svg" aria-hidden="true">
        <defs>
          <linearGradient id="qs-blade" x1="0" x2="1">
            <stop offset="0" stopColor="#d9dde8" />
            <stop offset="0.6" stopColor="#ffffff" />
            <stop offset="1" stopColor="#b9c0d3" />
          </linearGradient>
          <radialGradient id="qs-spot" cx="0.5" cy="0.6" r="0.6">
            <stop offset="0" stopColor="rgba(242,180,92,.35)" />
            <stop offset="1" stopColor="rgba(242,180,92,0)" />
          </radialGradient>
        </defs>
        <ellipse cx="200" cy="200" rx="170" ry="26" fill="url(#qs-spot)" />
        {piece === 'q' && <QueenScene {...props} />}
        {piece === 'b' && <BishopScene {...props} />}
        {piece === 'n' && <KnightScene {...props} />}
        {piece === 'r' && <RookScene {...props} />}
      </svg>
      <div className="qs-caption">
        <strong>{t('Xeque-mate')}</strong>
        <span>{t(CAPTION[piece])}</span>
      </div>
      <button type="button" className="btn ghost qs-skip" onClick={(e) => (e.stopPropagation(), onDone())}>
        {t('Pular')}
      </button>
    </div>
  );
}
