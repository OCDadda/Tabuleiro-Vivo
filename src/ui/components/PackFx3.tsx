/**
 * Efeitos dos pacotes Floresta, Faraó, Sakura, Mansão Assombrada e Medieval.
 * Mesmas regras dos outros efeitos: unidades = casas; posição no grupo
 * externo e animação CSS no grupo interno (desenho centrado em 0,0).
 */
import type { Color, Square } from 'chess.js';
import type { CSSProperties } from 'react';
import { renderPieceBody } from '../pieces/Piece';
import { squarePos } from './Board';
import type { MoveFxData } from './MoveFx';
import type { CaptureFxData } from './CaptureFx';
import type { ForkFxData } from './ForkFx';
import type { MateFxData } from './MateFx';

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function center(sq: Square, o: Color) {
  const p = squarePos(sq, o);
  return { x: p.x + 0.5, y: p.y + 0.5 };
}

function rand(seed: number) {
  const x = Math.sin(seed * 999.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Pontos ao longo do caminho, com um leve desvio aleatório. */
function along(a: { x: number; y: number }, b: { x: number; y: number }, n: number, seed: number, spread = 0.25) {
  return Array.from({ length: n }, (_, i) => {
    const f = n === 1 ? 0.5 : i / (n - 1);
    return {
      f,
      x: a.x + (b.x - a.x) * f + (rand(seed + i) - 0.5) * spread,
      y: a.y + (b.y - a.y) * f + (rand(seed * 3 + i) - 0.5) * spread,
    };
  });
}

/** Curva ondulada entre dois pontos (para raízes e teia). */
function wavy(a: { x: number; y: number }, b: { x: number; y: number }, amp: number, waves = 3) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  let d = `M${a.x.toFixed(3)} ${a.y.toFixed(3)}`;
  const steps = waves * 2;
  for (let i = 1; i <= steps; i++) {
    const f0 = (i - 0.5) / steps;
    const f1 = i / steps;
    const s = (i % 2 ? 1 : -1) * amp;
    d += ` Q${(a.x + dx * f0 + nx * s).toFixed(3)} ${(a.y + dy * f0 + ny * s).toFixed(3)} ${(a.x + dx * f1).toFixed(3)} ${(a.y + dy * f1).toFixed(3)}`;
  }
  return d;
}

const LEAF = 'M0 -0.1 Q0.1 -0.02 0 0.1 Q-0.1 -0.02 0 -0.1 Z';
const PETAL = 'M0 -0.07 Q0.07 -0.03 0.03 0.06 Q0 0.03 -0.03 0.06 Q-0.07 -0.03 0 -0.07 Z';

/* ============================================================== FLORESTA === */

/** Movimento: folhas caem pelo caminho da peça. */
export function LeafTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const n = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 3));
  const greens = ['#7fbf4d', '#5f9e3a', '#c9a23a', '#9ad85f'];
  return (
    <g>
      {along(a, b, n, fx.id).map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${1 + rand(fx.id * 5 + i) * 0.8})`}>
          <g className="pk-leaf" style={v({ animationDelay: `${p.f * 0.35}s`, '--dx': `${(rand(fx.id * 7 + i) - 0.5) * 0.4}px` })}>
            <path d={LEAF} fill={greens[i % greens.length]} stroke="#2f4a1c" strokeWidth="0.015" />
            <path d="M0 -0.08 V0.08" stroke="#2f4a1c" strokeWidth="0.01" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** Captura: vinhas sobem, enrolam a peça e a puxam para a terra. */
export function Vines({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  const vines = [
    'M0.08 1 Q0.05 0.6 0.35 0.55 Q0.7 0.5 0.55 0.3 Q0.4 0.15 0.6 0.08',
    'M0.92 1 Q0.95 0.65 0.65 0.6 Q0.3 0.55 0.45 0.35 Q0.6 0.18 0.4 0.1',
    'M0.5 1 Q0.3 0.8 0.5 0.7 Q0.75 0.6 0.5 0.45',
  ];
  return (
    <>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-vine-pull">{body}</g>
        </g>
      )}
      <g transform={`translate(${x} ${y})`} fill="none" strokeLinecap="round">
        {vines.map((d, i) => (
          <g key={i}>
            <path className="pk-vine" d={d} pathLength={1} stroke="#2f5a1f" strokeWidth="0.07" style={v({ animationDelay: `${i * 0.08}s, 1s` })} />
            <path className="pk-vine" d={d} pathLength={1} stroke="#6fb24a" strokeWidth="0.04" style={v({ animationDelay: `${i * 0.08}s, 1s` })} />
          </g>
        ))}
        {[
          [0.6, 0.08],
          [0.4, 0.1],
          [0.5, 0.45],
          [0.2, 0.58],
        ].map(([fx0, fy0], i) => (
          <g key={i} transform={`translate(${fx0} ${fy0})`}>
            <g className="pk-bloom" style={v({ animationDelay: `${0.4 + i * 0.07}s` })}>
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cy="-0.04" rx="0.025" ry="0.04" transform={`rotate(${a})`} fill={i % 2 ? '#ffd1e0' : '#fff3a8'} stroke="#7a4a5a" strokeWidth="0.008" />
              ))}
              <circle r="0.018" fill="#e8a33a" />
            </g>
          </g>
        ))}
      </g>
    </>
  );
}

/** Garfo: raízes correm pelo chão até cada alvo e brotam lá. */
export function Roots({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g fill="none" strokeLinecap="round">
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const d = wavy({ x: a.x, y: a.y + 0.3 }, { x: b.x, y: b.y + 0.3 }, 0.12, 3);
        return (
          <g key={t}>
            <path className="pk-tentacle" d={d} pathLength={1} stroke="#3f2a1c" strokeWidth="0.11" style={v({ animationDelay: `${i * 0.12}s, ${1.25 + i * 0.12}s` })} />
            <path className="pk-tentacle" d={d} pathLength={1} stroke="#8a6238" strokeWidth="0.06" style={v({ animationDelay: `${i * 0.12}s, ${1.25 + i * 0.12}s` })} />
            <g transform={`translate(${b.x} ${b.y + 0.3})`}>
              <g className="pk-sprout" style={v({ animationDelay: `${0.5 + i * 0.12}s` })}>
                <path d="M0 0 V-0.22" stroke="#4f8f3a" strokeWidth="0.035" />
                <path d="M0 -0.16 Q-0.14 -0.26 -0.18 -0.12 Q-0.06 -0.08 0 -0.16 Z M0 -0.2 Q0.14 -0.32 0.19 -0.17 Q0.07 -0.12 0 -0.2 Z" fill="#7fbf4d" stroke="#2f5a1f" strokeWidth="0.015" />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: a floresta toma o rei — vinhas, cogumelos e vaga-lumes. */
export function Overgrowth({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = squarePos(fx.king, o);
  const vines = [
    'M0.05 1 Q-0.05 0.5 0.3 0.4 Q0.6 0.32 0.5 0.1 Q0.42 -0.05 0.6 -0.1',
    'M0.95 1 Q1.05 0.55 0.7 0.5 Q0.35 0.45 0.45 0.2 Q0.55 0 0.35 -0.05',
    'M0.3 1 Q0.15 0.75 0.4 0.68 Q0.7 0.62 0.62 0.85',
  ];
  const shrooms = [
    [-0.15, 0.95, 1],
    [1.12, 0.9, 0.8],
    [0.15, 1.05, 0.7],
    [0.85, 1.05, 0.9],
  ];
  const flies = Array.from({ length: 14 }, (_, i) => ({
    x: rand(fx.id + i) * 8,
    y: rand(fx.id * 3 + i) * 8,
    delay: 0.6 + rand(fx.id * 7 + i) * 1.4,
  }));
  return (
    <g>
      {flies.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y})`}>
          <circle className="pk-firefly" r="0.05" fill="#f3ff8a" style={v({ animationDelay: `${f.delay}s`, '--dx': `${(rand(fx.id * 11 + i) - 0.5) * 0.8}px` })} />
        </g>
      ))}
      <g transform={`translate(${k.x} ${k.y})`} fill="none" strokeLinecap="round">
        {vines.map((d, i) => (
          <g key={i}>
            <path className="pk-overgrow" d={d} pathLength={1} stroke="#2f5a1f" strokeWidth="0.09" style={v({ animationDelay: `${0.2 + i * 0.15}s, 2.5s` })} />
            <path className="pk-overgrow" d={d} pathLength={1} stroke="#6fb24a" strokeWidth="0.05" style={v({ animationDelay: `${0.2 + i * 0.15}s, 2.5s` })} />
          </g>
        ))}
        {shrooms.map(([sx, sy, s], i) => (
          <g key={i} transform={`translate(${sx} ${sy}) scale(${s})`}>
            <g className="pk-mushroom" style={v({ animationDelay: `${0.8 + i * 0.15}s` })}>
              <path d="M-0.05 0 V-0.14 H0.05 V0 Z" fill="#f4ead8" stroke="#5a3a2a" strokeWidth="0.015" />
              <path d="M-0.16 -0.12 Q-0.16 -0.3 0 -0.3 Q0.16 -0.3 0.16 -0.12 Z" fill="#d9483b" stroke="#5a1a14" strokeWidth="0.015" />
              <circle cx="-0.06" cy="-0.2" r="0.025" fill="#fff" />
              <circle cx="0.06" cy="-0.22" r="0.02" fill="#fff" />
            </g>
          </g>
        ))}
      </g>
    </g>
  );
}

/* ================================================================= FARAÓ === */

/** Movimento: um rastro de areia que o vento leva. */
export function SandTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const n = Math.max(8, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 7));
  return (
    <g>
      <line className="pk-sand-streak" x1={a.x} y1={a.y + 0.32} x2={b.x} y2={b.y + 0.32} pathLength={1} stroke="#e3b85f" strokeWidth="0.08" strokeLinecap="round" />
      {along({ x: a.x, y: a.y + 0.3 }, { x: b.x, y: b.y + 0.3 }, n, fx.id, 0.2).map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <circle
            className="pk-grain"
            r={0.018 + rand(fx.id * 5 + i) * 0.025}
            fill={i % 3 ? '#e3b85f' : '#b8862f'}
            stroke="#7a5418"
            strokeWidth="0.006"
            style={v({ animationDelay: `${0.1 + p.f * 0.35}s`, '--dx': `${0.2 + rand(fx.id * 7 + i) * 0.3}px`, '--dy': `${-0.1 - rand(fx.id * 9 + i) * 0.2}px` })}
          />
        </g>
      ))}
    </g>
  );
}

/** Captura: areia movediça — a peça gira e afunda num redemoinho. */
export function Quicksand({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  return (
    <>
      <g transform={`translate(${x + 0.5} ${y + 0.62})`}>
        <g className="pk-swirl-base">
          <ellipse rx="0.46" ry="0.22" fill="#d9a85a" stroke="#8a5a1a" strokeWidth="0.02" />
          <g className="pk-swirl">
            <path d="M0 0 m0.04 0 a0.04 0.04 0 1 1 -0.08 0 a0.12 0.12 0 0 1 0.2 0 a0.2 0.2 0 0 1 -0.34 0 a0.3 0.3 0 0 1 0.52 0" transform="scale(1 0.48)" fill="none" stroke="#8a5a1a" strokeWidth="0.03" />
          </g>
        </g>
      </g>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-quicksand">{body}</g>
        </g>
      )}
    </>
  );
}

function Scarab() {
  return (
    <g stroke="#2a1a05" strokeWidth="0.012">
      <path d="M-0.09 -0.04 L-0.14 -0.08 M0.09 -0.04 L0.14 -0.08 M-0.1 0.02 L-0.15 0.03 M0.1 0.02 L0.15 0.03 M-0.08 0.07 L-0.13 0.12 M0.08 0.07 L0.13 0.12" fill="none" />
      <ellipse cy="0.03" rx="0.09" ry="0.11" fill="#2fa58a" />
      <path d="M0 -0.08 V0.14" fill="none" />
      <ellipse cy="-0.1" rx="0.06" ry="0.04" fill="#1f6b5a" />
      <circle cx="-0.03" cy="0.01" r="0.015" fill="#c8f2e6" stroke="none" />
    </g>
  );
}

/** Garfo: escaravelhos correm até cada alvo. */
export function Scarabs({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        return (
          <g key={t}>
            {[-1, 0, 1].map((k) => {
              const len = Math.hypot(dx, dy) || 1;
              const ox = (-dy / len) * k * 0.16;
              const oy = (dx / len) * k * 0.16;
              return (
                <g key={k} transform={`translate(${a.x + ox} ${a.y + oy})`}>
                  <g className="pk-crawl" style={v({ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${i * 0.1 + (k + 1) * 0.12}s` })}>
                    <g transform={`rotate(${ang}) scale(1.4)`}>
                      <Scarab />
                    </g>
                  </g>
                </g>
              );
            })}
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="pk-halo" r="0.44" fill="none" stroke="#e3b85f" strokeWidth="0.06" style={v({ animationDelay: `${0.85 + i * 0.1}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: tempestade de areia e o rei enfaixado como múmia. */
export function Mummy({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = squarePos(fx.king, o);
  const streaks = Array.from({ length: 22 }, (_, i) => ({
    y: rand(fx.id + i) * 8,
    w: 0.6 + rand(fx.id * 3 + i) * 1.4,
    delay: rand(fx.id * 5 + i) * 1.6,
  }));
  const wraps = [0.18, 0.32, 0.46, 0.6, 0.74, 0.88];
  return (
    <g>
      {streaks.map((s, i) => (
        <g key={i} transform={`translate(-2 ${s.y})`}>
          <line className="pk-storm" x1="0" y1="0" x2={s.w} y2="-0.05" stroke="rgba(227,184,95,.75)" strokeWidth="0.04" strokeLinecap="round" style={v({ animationDelay: `${s.delay}s` })} />
        </g>
      ))}
      <g transform={`translate(${k.x} ${k.y})`}>
        {wraps.map((wy, i) => (
          <path
            key={i}
            className="pk-bandage"
            d={`M0.16 ${wy + 0.05} L0.84 ${wy - 0.05}`}
            pathLength={1}
            stroke="#efe4c8"
            strokeWidth="0.1"
            strokeLinecap="round"
            style={v({ animationDelay: `${0.6 + i * 0.16}s, 2.6s` })}
          />
        ))}
        <g className="pk-mummy-eyes">
          <circle cx="0.42" cy="0.28" r="0.035" fill="#ffe07a" />
          <circle cx="0.58" cy="0.27" r="0.035" fill="#ffe07a" />
        </g>
      </g>
    </g>
  );
}

/* ================================================================ SAKURA === */

/** Movimento: umas poucas pétalas de cerejeira formam um rastro atrás da peça. */
export function PetalTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.min(7, Math.max(4, Math.round(len * 2)));
  return (
    <g>
      {along({ x: a.x, y: a.y + 0.1 }, { x: b.x, y: b.y + 0.1 }, n, fx.id, 0.3).map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${Math.round(rand(fx.id * 11 + i) * 360)}) scale(${2.8 + rand(fx.id * 5 + i) * 0.9})`}>
          <g className="pk-petal" style={v({ animationDelay: `${p.f * 0.38}s`, '--dx': `${(rand(fx.id * 7 + i) - 0.5) * 0.16}px` })}>
            <path d={PETAL} fill={i % 3 ? '#f7b8c8' : '#fde3ea'} stroke="#b25a72" strokeWidth="0.008" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** Captura: a peça se dobra num grou de papel que sai voando. */
export function PaperCrane({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  return (
    <>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-fold">{body}</g>
        </g>
      )}
      <g transform={`translate(${x + 0.5} ${y + 0.5})`}>
        <g className="pk-crane">
          <g stroke="#7a4a5a" strokeWidth="0.012" strokeLinejoin="round">
            <path d="M-0.28 0.02 L0 0.06 L0.24 -0.12 L0.08 0.04 Z" fill="#fbe3ea" />
            <path className="pk-wing" d="M-0.06 0.04 L0.04 -0.3 L0.1 0.03 Z" fill="#f7b8c8" />
            <path d="M-0.28 0.02 L-0.34 -0.12 L-0.2 0.01 Z" fill="#fbe3ea" />
            <path d="M0.24 -0.12 L0.3 -0.2 L0.26 -0.1 Z" fill="#fbe3ea" />
          </g>
        </g>
      </g>
    </>
  );
}

/** Garfo: lanternas de papel flutuam até cada alvo e acendem. */
export function Lanterns({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={t}>
            <g transform={`translate(${a.x} ${a.y})`}>
              <g className="pk-lantern" style={v({ '--dx': `${b.x - a.x}px`, '--dy': `${b.y - a.y - 0.42}px`, animationDelay: `${i * 0.15}s` })}>
                <line y1="-0.2" y2="-0.14" stroke="#3a2a1c" strokeWidth="0.015" />
                <rect x="-0.08" y="-0.15" width="0.16" height="0.025" fill="#3a2a1c" />
                <ellipse rx="0.12" ry="0.14" fill="#e8434f" stroke="#7a1a22" strokeWidth="0.015" />
                <ellipse className="pk-lantern-glow" rx="0.07" ry="0.1" fill="#ffd36b" />
                <path d="M-0.11 -0.04 H0.11 M-0.11 0.04 H0.11" stroke="#7a1a22" strokeWidth="0.01" />
                <rect x="-0.08" y="0.125" width="0.16" height="0.025" fill="#3a2a1c" />
              </g>
            </g>
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="pk-halo" r="0.44" fill="none" stroke="#f7b8c8" strokeWidth="0.06" strokeDasharray="0.12 0.06" style={v({ animationDelay: `${0.9 + i * 0.15}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: a lua cheia nasce, pétalas caem e um gongo soa; o rei vira pedra. */
export function MoonPetals({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  const petals = Array.from({ length: 30 }, (_, i) => ({
    x: rand(fx.id + i) * 8,
    s: 1.2 + rand(fx.id * 7 + i) * 1.2,
    delay: rand(fx.id * 13 + i) * 1.8,
    drift: (rand(fx.id * 17 + i) - 0.5) * 1.2,
  }));
  return (
    <g>
      <g transform={`translate(${k.x} ${k.y})`}>
        <g className="pk-moon">
          <circle r="1.15" fill="rgba(255,244,214,.55)" />
          <circle r="0.95" fill="rgba(255,248,230,.75)" stroke="#f3e2b8" strokeWidth="0.03" />
          <circle cx="-0.3" cy="-0.2" r="0.12" fill="rgba(220,200,160,.4)" />
          <circle cx="0.25" cy="0.3" r="0.09" fill="rgba(220,200,160,.4)" />
        </g>
        {[0, 1, 2].map((n) => (
          <circle key={n} className="pk-gong" r="0.5" fill="none" stroke="#c9a24a" strokeWidth="0.05" style={v({ animationDelay: `${0.9 + n * 0.25}s` })} />
        ))}
      </g>
      {petals.map((p, i) => (
        <g key={i} transform={`translate(${p.x} -0.3) scale(${p.s})`}>
          <g className="pk-snow" style={v({ '--drift': `${p.drift / p.s}px`, animationDelay: `${p.delay}s` })}>
            <path d={PETAL} fill="#f7b8c8" stroke="#b25a72" strokeWidth="0.008" />
          </g>
        </g>
      ))}
    </g>
  );
}

/* ===================================================== MANSÃO ASSOMBRADA === */

function Bat({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <g className="pk-flap">
        <path d="M0 0 Q-0.08 -0.1 -0.2 -0.06 Q-0.16 0 -0.18 0.04 Q-0.1 0 -0.05 0.04 Z M0 0 Q0.08 -0.1 0.2 -0.06 Q0.16 0 0.18 0.04 Q0.1 0 0.05 0.04 Z" fill="#1d1428" stroke="#b89ad9" strokeWidth="0.01" />
      </g>
      <ellipse cy="0.01" rx="0.035" ry="0.045" fill="#1d1428" stroke="#b89ad9" strokeWidth="0.01" />
      <circle cx="-0.012" cy="0" r="0.008" fill="#ff5a5a" />
      <circle cx="0.012" cy="0" r="0.008" fill="#ff5a5a" />
    </g>
  );
}

/** Movimento: morcegos voam pelo caminho da peça. */
export function BatTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${a.x + (rand(fx.id + i) - 0.5) * 0.4} ${a.y - 0.1 + (rand(fx.id * 3 + i) - 0.5) * 0.4})`}>
          <g className="pk-bat-fly" style={v({ '--dx': `${b.x - a.x}px`, '--dy': `${b.y - a.y - 0.3}px`, animationDelay: `${i * 0.1}s` })}>
            <Bat s={1.2 + i * 0.25} />
          </g>
        </g>
      ))}
    </g>
  );
}

const GHOST = 'M-0.16 0.2 V-0.04 Q-0.16 -0.24 0 -0.24 Q0.16 -0.24 0.16 -0.04 V0.2 L0.1 0.15 L0.05 0.2 L0 0.15 L-0.05 0.2 L-0.1 0.15 Z';

/** Captura: a alma da peça sai flutuando e some. */
export function Soul({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  return (
    <>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-soul-fade">{body}</g>
        </g>
      )}
      <g transform={`translate(${x + 0.5} ${y + 0.45})`}>
        <g className="pk-soul">
          <path d={GHOST} fill="rgba(235,245,240,.85)" stroke="#7dffb0" strokeWidth="0.02" />
          <ellipse cx="-0.06" cy="-0.07" rx="0.025" ry="0.035" fill="#2a1f30" />
          <ellipse cx="0.06" cy="-0.07" rx="0.025" ry="0.035" fill="#2a1f30" />
          <ellipse cy="0.04" rx="0.03" ry="0.04" fill="#2a1f30" />
        </g>
      </g>
    </>
  );
}

/** Garfo: fios de teia até cada alvo, e uma aranha desce em cada um. */
export function SpiderWeb({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g fill="none" strokeLinecap="round">
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const p = squarePos(t, o);
        return (
          <g key={t}>
            <path className="pk-tentacle" d={wavy(a, b, 0.04, 4)} pathLength={1} stroke="rgba(240,240,255,.9)" strokeWidth="0.022" style={v({ animationDelay: `${i * 0.12}s, ${1.3 + i * 0.12}s` })} />
            <g transform={`translate(${b.x} ${b.y})`}>
              <g className="pk-web" style={v({ animationDelay: `${0.45 + i * 0.12}s` })}>
                {[0, 45, 90, 135].map((ang) => (
                  <path key={ang} d="M-0.4 0 H0.4" transform={`rotate(${ang})`} stroke="rgba(240,240,255,.85)" strokeWidth="0.014" />
                ))}
                {[0.13, 0.25, 0.37].map((r) => (
                  <polygon
                    key={r}
                    points={Array.from({ length: 8 }, (_, k) => `${(Math.cos((k * Math.PI) / 4) * r).toFixed(3)},${(Math.sin((k * Math.PI) / 4) * r).toFixed(3)}`).join(' ')}
                    stroke="rgba(240,240,255,.8)"
                    strokeWidth="0.012"
                  />
                ))}
              </g>
            </g>
            <g transform={`translate(${p.x + 0.78} ${p.y})`}>
              <g className="pk-spider" style={v({ animationDelay: `${0.6 + i * 0.12}s` })}>
                <line y1="-0.4" y2="0" stroke="rgba(240,240,255,.9)" strokeWidth="0.012" />
                <path d="M-0.07 -0.02 L-0.12 -0.07 M-0.07 0.01 L-0.13 0 M-0.07 0.03 L-0.12 0.08 M0.07 -0.02 L0.12 -0.07 M0.07 0.01 L0.13 0 M0.07 0.03 L0.12 0.08" stroke="#1d1428" strokeWidth="0.016" />
                <ellipse cy="0.02" rx="0.06" ry="0.07" fill="#1d1428" stroke="#b89ad9" strokeWidth="0.01" />
                <circle cx="-0.02" cy="-0.01" r="0.01" fill="#ff5a5a" />
                <circle cx="0.02" cy="-0.01" r="0.01" fill="#ff5a5a" />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: lua cheia, revoada de morcegos e uma lápide no lugar do rei. */
export function Grave({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  return (
    <g>
      <g transform={`translate(${k.x + 0.9} ${Math.max(0.6, k.y - 1.4)})`}>
        <g className="pk-moon">
          <circle r="0.55" fill="#f3f0d8" stroke="#c9c39a" strokeWidth="0.03" />
          <circle cx="0.22" cy="-0.1" r="0.5" fill="rgba(29,20,40,.55)" />
        </g>
      </g>
      {Array.from({ length: 10 }, (_, i) => {
        const ang = rand(fx.id + i) * Math.PI * 2;
        const dist = 1.6 + rand(fx.id * 3 + i) * 2;
        return (
          <g key={i} transform={`translate(${k.x} ${k.y})`}>
            <g className="pk-bat-fly pk-bat-swarm" style={v({ '--dx': `${Math.cos(ang) * dist}px`, '--dy': `${Math.sin(ang) * dist - 0.6}px`, animationDelay: `${0.3 + i * 0.07}s` })}>
              <Bat s={1.6 + rand(fx.id * 5 + i)} />
            </g>
          </g>
        );
      })}
      <g transform={`translate(${k.x} ${k.y + 0.42})`}>
        <g className="pk-tomb">
          <path d="M-0.3 0 V-0.5 Q-0.3 -0.78 0 -0.78 Q0.3 -0.78 0.3 -0.5 V0 Z" fill="#8a8496" stroke="#2a2433" strokeWidth="0.03" />
          <path d="M0 -0.66 V-0.3 M-0.12 -0.54 H0.12" stroke="#2a2433" strokeWidth="0.045" strokeLinecap="round" />
          <path d="M-0.22 -0.12 H0.22" stroke="#5c566a" strokeWidth="0.025" />
          <path d="M-0.42 0.02 Q0 -0.1 0.42 0.02 Z" fill="#3f6b3a" stroke="#1f3a1c" strokeWidth="0.02" />
        </g>
      </g>
    </g>
  );
}

/* ============================================================== MEDIEVAL === */

/** Movimento: marcas de ferradura pelo caminho, com poeirinha. */
export function Hoofprints({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const n = Math.max(3, Math.round(len * 2.2));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const f = (i + 0.5) / n;
        const side = i % 2 ? 1 : -1;
        const x = a.x + dx * f + nx * side * 0.12;
        const y = a.y + dy * f + ny * side * 0.12 + 0.15;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${ang})`}>
            <g className="pk-hoof" style={v({ animationDelay: `${f * 0.4}s` })}>
              <path d="M-0.07 0.07 V0 A0.07 0.07 0 0 1 0.07 0 V0.07" fill="none" stroke="#5a4632" strokeWidth="0.03" strokeLinecap="round" />
              <circle cx="-0.045" cy="0.01" r="0.008" fill="#d8d2c4" />
              <circle cx="0.045" cy="0.01" r="0.008" fill="#d8d2c4" />
              <circle className="pk-hoof-dust" r="0.12" fill="rgba(200,185,160,.45)" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Captura: uma pedra de catapulta cai do alto e esmaga a peça. */
export function Catapult({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  // A pedra vem do lado de fora do tabuleiro mais próximo.
  const sx = x < 4 ? -x - 1.5 : 9.5 - x;
  const sy = -y - 2;
  return (
    <>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-crush">{body}</g>
        </g>
      )}
      <g transform={`translate(${x + 0.5} ${y + 0.55})`}>
        <g className="pk-boulder" style={v({ '--sx': `${sx}px`, '--sy': `${sy}px` })}>
          <path d="M-0.2 -0.05 Q-0.18 -0.2 -0.02 -0.22 Q0.16 -0.2 0.21 -0.05 Q0.22 0.14 0.04 0.19 Q-0.16 0.2 -0.2 -0.05 Z" fill="#8a8478" stroke="#3a3630" strokeWidth="0.025" />
          <path d="M-0.08 -0.1 L0 -0.02 L0.1 -0.08 M-0.05 0.08 L0.06 0.05" stroke="#5a554c" strokeWidth="0.02" fill="none" />
        </g>
        <g className="pk-thud">
          <ellipse rx="0.48" ry="0.16" fill="rgba(190,175,150,.55)" />
        </g>
        {Array.from({ length: 8 }, (_, i) => (
          <circle
            key={i}
            className="pk-debris"
            r={0.03 + rand(fx.id + i) * 0.035}
            fill={i % 2 ? '#8a8478' : '#a89f8e'}
            stroke="#3a3630"
            strokeWidth="0.01"
            style={v({ '--dx': `${(rand(fx.id * 3 + i) - 0.5) * 1.3}px`, '--dy': `${-0.2 - rand(fx.id * 5 + i) * 0.4}px`, animationDelay: '0.45s' })}
          />
        ))}
      </g>
    </>
  );
}

function Arrow() {
  return (
    <g>
      <line x1="-0.28" y1="0" x2="0.18" y2="0" stroke="#6b4226" strokeWidth="0.03" />
      <path d="M0.16 -0.045 L0.28 0 L0.16 0.045 Z" fill="#c3c9d3" stroke="#3a3f4b" strokeWidth="0.012" />
      <path d="M-0.28 0 L-0.34 -0.05 L-0.22 -0.05 L-0.18 0 L-0.22 0.05 L-0.34 0.05 Z" fill="#e8e0d0" stroke="#7a6a58" strokeWidth="0.01" />
    </g>
  );
}

/** Garfo: uma saraivada de flechas voa em arco até cada alvo. */
export function ArrowVolley({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={t}>
            {[-1, 0, 1].map((k) => {
              const ox = k * 0.16;
              const dx = b.x - a.x + ox;
              const dy = b.y - a.y - 0.1 + Math.abs(k) * 0.08;
              const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
              const lift = 0.25 + Math.hypot(dx, dy) * 0.18;
              return (
                <g key={k} transform={`translate(${a.x} ${a.y})`}>
                  <g className="pk-arrow" style={v({ '--dx': `${dx}px`, '--dy': `${dy}px`, '--lift': `${-lift}px`, animationDelay: `${i * 0.12 + (k + 1) * 0.07}s, ${1.3 + i * 0.12}s` })}>
                    <g transform={`rotate(${ang})`}>
                      <Arrow />
                    </g>
                  </g>
                </g>
              );
            })}
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="pk-halo" r="0.44" fill="none" stroke="#b8322e" strokeWidth="0.06" style={v({ animationDelay: `${0.75 + i * 0.12}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: a grade do castelo despenca sobre o rei e levanta poeira. */
export function Portcullis({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = squarePos(fx.king, o);
  return (
    <g>
      <g transform={`translate(${k.x} ${k.y})`}>
        <g className="pk-gate">
          {[0.12, 0.31, 0.5, 0.69, 0.88].map((gx) => (
            <g key={gx}>
              <rect x={gx - 0.035} y="-0.02" width="0.07" height="1" fill="#4a4e58" stroke="#1f2229" strokeWidth="0.015" />
              <path d={`M${gx - 0.035} 0.98 L${gx} 1.08 L${gx + 0.035} 0.98 Z`} fill="#8d95a3" stroke="#1f2229" strokeWidth="0.012" />
            </g>
          ))}
          {[0.2, 0.5, 0.8].map((gy) => (
            <rect key={gy} x="0.02" y={gy - 0.03} width="0.96" height="0.06" fill="#5a606c" stroke="#1f2229" strokeWidth="0.015" />
          ))}
          {[0.2, 0.5, 0.8].flatMap((gy) =>
            [0.12, 0.31, 0.5, 0.69, 0.88].map((gx) => <circle key={`${gx}-${gy}`} cx={gx} cy={gy} r="0.022" fill="#d9a43a" />),
          )}
        </g>
      </g>
      <g transform={`translate(${k.x + 0.5} ${k.y + 1})`}>
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i} transform={`translate(${(i - 3) * 0.16} 0)`}>
            <circle className="pk-gate-dust" r={0.12 + rand(fx.id + i) * 0.1} fill="rgba(190,175,150,.6)" style={v({ '--dx': `${(i - 3) * 0.12}px` })} />
          </g>
        ))}
      </g>
    </g>
  );
}
