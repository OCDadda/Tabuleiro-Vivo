/**
 * Efeitos dos pacotes Inverno e Fundo do Mar. Mesmas regras dos outros
 * efeitos: unidades = casas; posição no grupo externo e animação CSS no
 * grupo interno.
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

/** Floco de neve de 6 pontas (raio 1, escalado por quem usa). */
function Flake({ r, color = '#ffffff' }: { r: number; color?: string }) {
  const arms = [0, 60, 120].map((a) => {
    const rad = (a * Math.PI) / 180;
    return `M${(-Math.cos(rad) * r).toFixed(3)} ${(-Math.sin(rad) * r).toFixed(3)} L${(Math.cos(rad) * r).toFixed(3)} ${(Math.sin(rad) * r).toFixed(3)}`;
  });
  // Contorno azul por baixo: o floco aparece também nas casas claras.
  return (
    <>
      <path d={arms.join(' ')} stroke="#4f8fbf" strokeWidth={r * 0.5} strokeLinecap="round" fill="none" />
      <path d={arms.join(' ')} stroke={color} strokeWidth={r * 0.26} strokeLinecap="round" fill="none" />
    </>
  );
}

/* =============================================================== INVERNO === */

/** Movimento: risco de gelo de patins, com flocos e um cristal no destino. */
export function SkateTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // Dois riscos paralelos, como lâminas de patins.
  const px = (-(b.y - a.y) / len) * 0.07;
  const py = ((b.x - a.x) / len) * 0.07;
  const flakes = Math.max(3, Math.round(len * 2.5));
  return (
    <g fill="none" strokeLinecap="round">
      {[-1, 1].map((s) => (
        <line
          key={s}
          className="pk-skate"
          x1={a.x + px * s}
          y1={a.y + 0.3 + py * s}
          x2={b.x + px * s}
          y2={b.y + 0.3 + py * s}
          pathLength={1}
          stroke="#9fd3f2"
          strokeWidth="0.04"
        />
      ))}
      {Array.from({ length: flakes }, (_, i) => {
        const f = (i + 0.5) / flakes;
        return (
          <g key={i} transform={`translate(${a.x + (b.x - a.x) * f + (rand(fx.id + i) - 0.5) * 0.3} ${a.y + 0.2 + (b.y - a.y) * f})`}>
            <g className="pk-flake-pop" style={v({ animationDelay: `${0.1 + f * 0.3}s` })}>
              <Flake r={0.06 + rand(fx.id * 5 + i) * 0.04} />
            </g>
          </g>
        );
      })}
      <g transform={`translate(${b.x} ${b.y + 0.3})`}>
        <g className="pk-crystal">
          <ellipse rx="0.4" ry="0.13" fill="rgba(200,235,255,.35)" stroke="#e6f6ff" strokeWidth="0.03" />
        </g>
      </g>
    </g>
  );
}

const ICE_SHARDS: [string, number, number][] = [
  ['0,0 38,0 30,40 0,30', -0.55, -0.6],
  ['38,0 100,0 100,35 30,40', 0.55, -0.65],
  ['0,30 30,40 25,100 0,100', -0.7, 0.15],
  ['30,40 100,35 100,100 70,100', 0.7, 0.1],
  ['25,100 30,40 70,100', 0, 0.45],
];

/** Captura: a peça vira um bloco de gelo e se estilhaça. */
export function Freeze({ fx, o }: { fx: CaptureFxData; o: Color }) {
  if (!fx.piece || !fx.color) return null;
  const { x, y } = squarePos(fx.square, o);
  const body = renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado');
  return (
    <>
      <g transform={`translate(${x} ${y}) scale(0.01)`}>
        <g className="pk-freeze-ghost">{body}</g>
        <g className="pk-ice-block">
          <rect x="12" y="6" width="76" height="88" rx="8" fill="rgba(190,230,255,.55)" stroke="#f2fbff" strokeWidth="3" />
          <path d="M22 16 L40 50 M30 12 L36 24 M70 60 L78 80" stroke="rgba(255,255,255,.9)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <defs>
          {ICE_SHARDS.map(([pts], i) => (
            <clipPath key={i} id={`ice-${fx.id}-${i}`}>
              <polygon points={pts} />
            </clipPath>
          ))}
        </defs>
        {ICE_SHARDS.map(([pts, dx, dy], i) => (
          <g key={i} className="pk-ice-shard" style={v({ '--dx': `${dx * 70}px`, '--dy': `${dy * 70}px`, '--rot': `${(i % 2 ? 1 : -1) * (40 + i * 15)}deg` })}>
            <g clipPath={`url(#ice-${fx.id}-${i})`}>
              <rect x="12" y="6" width="76" height="88" rx="8" fill="rgba(200,236,255,.85)" />
              <g opacity="0.55">{body}</g>
            </g>
            <polygon points={pts} fill="none" stroke="#ffffff" strokeWidth="2" />
          </g>
        ))}
      </g>
      <g transform={`translate(${x + 0.5} ${y + 0.5})`}>
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${(rand(fx.id + i) - 0.5) * 0.8} ${(rand(fx.id * 3 + i) - 0.5) * 0.6})`}>
            <g className="pk-flake-pop" style={v({ animationDelay: `${0.55 + i * 0.05}s` })}>
              <Flake r={0.08} />
            </g>
          </g>
        ))}
      </g>
    </>
  );
}

/** Garfo: vento gelado leva flocos até cada alvo, que ganha um anel de gelo. */
export function ColdGust({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g fill="none" strokeLinecap="round">
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        return (
          <g key={t}>
            {[-1, 0, 1].map((k) => {
              const off = k * 0.14;
              const mx = a.x + dx / 2 + nx * (off + 0.18);
              const my = a.y + dy / 2 + ny * (off + 0.18);
              return (
                <path
                  key={k}
                  className="pk-gust"
                  d={`M${a.x + nx * off} ${a.y + ny * off} Q${mx} ${my} ${b.x + nx * off} ${b.y + ny * off}`}
                  pathLength={1}
                  stroke="#7fc0ea"
                  strokeWidth="0.045"
                  style={v({ animationDelay: `${i * 0.1 + (k + 1) * 0.05}s, ${1.1 + i * 0.1}s` })}
                />
              );
            })}
            {[0, 1, 2].map((n) => (
              <g key={n} transform={`translate(${a.x} ${a.y})`}>
                <g className="pk-travel" style={v({ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${0.15 + n * 0.14 + i * 0.1}s` })}>
                  <Flake r={0.09} />
                </g>
              </g>
            ))}
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="pk-halo" r="0.44" stroke="#7fc0ea" strokeWidth="0.06" strokeDasharray="0.05 0.08" style={v({ animationDelay: `${0.75 + i * 0.1}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: nevasca no tabuleiro e o rei preso num bloco de gelo. */
export function Blizzard({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = squarePos(fx.king, o);
  const flakes = Array.from({ length: 34 }, (_, i) => ({
    x: rand(fx.id + i) * 8,
    r: 0.05 + rand(fx.id * 7 + i) * 0.07,
    delay: rand(fx.id * 13 + i) * 1.6,
    drift: (rand(fx.id * 17 + i) - 0.5) * 0.8,
  }));
  return (
    <g>
      {flakes.map((f, i) => (
        <g key={i} transform={`translate(${f.x} -0.3)`}>
          <g className="pk-snow" style={v({ '--drift': `${f.drift}px`, animationDelay: `${f.delay}s` })}>
            <Flake r={f.r} />
          </g>
        </g>
      ))}
      <g transform={`translate(${k.x + 0.5} ${k.y + 0.5})`}>
        <g className="pk-ice-tomb">
          <rect x="-0.44" y="-0.46" width="0.88" height="0.92" rx="0.08" fill="rgba(190,230,255,.45)" stroke="#f2fbff" strokeWidth="0.04" />
          <path d="M-0.32 -0.34 L-0.12 0.05 M-0.24 -0.4 L-0.16 -0.26 M0.2 0.12 L0.3 0.32" stroke="rgba(255,255,255,.9)" strokeWidth="0.035" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

/* ========================================================== FUNDO DO MAR === */

/** Movimento: bolhas sobem pelo caminho. */
export function BubbleTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const n = Math.max(5, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 4));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const f = i / (n - 1);
        const r = 0.06 + rand(fx.id + i) * 0.07;
        return (
          <g key={i} transform={`translate(${a.x + (b.x - a.x) * f + (rand(fx.id * 3 + i) - 0.5) * 0.25} ${a.y + 0.25 + (b.y - a.y) * f})`}>
            <circle
              className="pk-bubble"
              r={r}
              fill="rgba(160,222,250,.35)"
              stroke="#3e9fd0"
              strokeWidth="0.024"
              style={v({ animationDelay: `${f * 0.35}s`, '--wob': `${(rand(fx.id * 7 + i) - 0.5) * 0.2}px` })}
            />
          </g>
        );
      })}
    </g>
  );
}

const SHELL_TOP = 'M-0.42 0.04 Q-0.4 -0.36 0 -0.38 Q0.4 -0.36 0.42 0.04 Z';
const SHELL_BOTTOM = 'M-0.42 0.04 Q-0.36 0.3 0 0.3 Q0.36 0.3 0.42 0.04 Z';
const SHELL_RIDGES = 'M-0.25 0.01 Q-0.22 -0.2 -0.08 -0.3 M0 0.02 V-0.34 M0.25 0.01 Q0.22 -0.2 0.08 -0.3';

/** Captura: uma ostra gigante abre, engole a peça e mostra uma pérola. */
export function Clam({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = fx.piece && fx.color ? renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado') : null;
  return (
    <>
      <g transform={`translate(${x + 0.5} ${y + 0.62})`}>
        <g className="pk-clam">
          <path d={SHELL_BOTTOM} fill="#c9a8d8" stroke="#5c3f6e" strokeWidth="0.03" />
          <ellipse cx="0" cy="0.06" rx="0.34" ry="0.08" fill="#f4dff0" />
        </g>
      </g>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-swallow">{body}</g>
        </g>
      )}
      <g transform={`translate(${x + 0.5} ${y + 0.66})`}>
        <g className="pk-pearl">
          <circle r="0.08" fill="#fbf6ff" stroke="#c9b8de" strokeWidth="0.02" />
          <circle cx="-0.025" cy="-0.025" r="0.025" fill="#ffffff" />
        </g>
      </g>
      <g transform={`translate(${x + 0.5} ${y + 0.66})`}>
        <g className="pk-clam-top">
          <path d={SHELL_TOP} fill="#d9bce6" stroke="#5c3f6e" strokeWidth="0.03" />
          <path d={SHELL_RIDGES} fill="none" stroke="#8f6aa6" strokeWidth="0.025" />
        </g>
      </g>
    </>
  );
}

/** Garfo: tentáculos se esticam até os alvos e os enlaçam. */
export function Tentacles({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g fill="none" strokeLinecap="round">
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const bend = (i % 2 ? -1 : 1) * 0.45;
        const c1x = a.x + dx * 0.3 + nx * bend;
        const c1y = a.y + dy * 0.3 + ny * bend;
        const c2x = a.x + dx * 0.7 - nx * bend;
        const c2y = a.y + dy * 0.7 - ny * bend;
        const d = `M${a.x} ${a.y + 0.2} C${c1x} ${c1y} ${c2x} ${c2y} ${b.x} ${b.y + 0.15}`;
        const suckers = [0.3, 0.45, 0.6, 0.75].map((f) => {
          // Ponto aproximado na curva de Bézier.
          const u = 1 - f;
          const px = u * u * u * a.x + 3 * u * u * f * c1x + 3 * u * f * f * c2x + f * f * f * b.x;
          const py = u * u * u * (a.y + 0.2) + 3 * u * u * f * c1y + 3 * u * f * f * c2y + f * f * f * (b.y + 0.15);
          return [px, py];
        });
        return (
          <g key={t}>
            <path className="pk-tentacle" d={d} pathLength={1} stroke="#4f2f7a" strokeWidth="0.17" style={v({ animationDelay: `${i * 0.12}s, ${1.25 + i * 0.12}s` })} />
            <path className="pk-tentacle" d={d} pathLength={1} stroke="#9a6ad6" strokeWidth="0.12" style={v({ animationDelay: `${i * 0.12}s, ${1.25 + i * 0.12}s` })} />
            {suckers.map(([px, py], k) => (
              <g key={k} transform={`translate(${px} ${py})`}>
                <circle className="pk-sucker" r="0.028" fill="#f1dcff" style={v({ animationDelay: `${0.35 + k * 0.05 + i * 0.12}s` })} />
              </g>
            ))}
            <g transform={`translate(${b.x} ${b.y + 0.15})`}>
              <ellipse className="pk-wrap" rx="0.36" ry="0.13" stroke="#9a6ad6" strokeWidth="0.09" style={v({ animationDelay: `${0.6 + i * 0.12}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: uma onda passa, o rei afunda entre bolhas e uma âncora desce. */
export function Shipwreck({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  const waveY = Math.max(0.15, k.y - 0.55);
  let wave = `M-0.5 ${waveY}`;
  for (let i = 0; i <= 18; i++) wave += ` Q${i * 0.5 - 0.25} ${waveY + (i % 2 ? 0.12 : -0.12)} ${i * 0.5} ${waveY}`;
  return (
    <g>
      <g className="pk-wave">
        <path d={`${wave} V${k.y + 0.6} H-0.5 Z`} fill="rgba(47,134,173,.35)" stroke="#bfefff" strokeWidth="0.04" />
      </g>
      <g transform={`translate(${k.x + 0.32} ${Math.max(0.2, k.y - 0.9)})`}>
        <g className="pk-anchor">
          <line x1="0" y1="-0.9" x2="0" y2="-0.18" stroke="#3a3f4d" strokeWidth="0.03" strokeDasharray="0.06 0.04" />
          <path d="M0 -0.18 V0.22 M-0.09 -0.08 H0.09 M-0.16 0.1 Q0 0.3 0.16 0.1" fill="none" stroke="#3a3f4d" strokeWidth="0.05" strokeLinecap="round" />
          <circle cx="0" cy="-0.2" r="0.04" fill="none" stroke="#3a3f4d" strokeWidth="0.03" />
        </g>
      </g>
      <g transform={`translate(${k.x} ${k.y + 0.2})`}>
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i} transform={`translate(${(rand(fx.id + i) - 0.5) * 0.7} 0)`}>
            <circle
              className="pk-rise"
              r={0.04 + rand(fx.id * 5 + i) * 0.06}
              fill="rgba(160,222,250,.35)"
              stroke="#3e9fd0"
              strokeWidth="0.024"
              style={v({ animationDelay: `${0.5 + i * 0.13}s`, '--wob': `${(rand(fx.id * 9 + i) - 0.5) * 0.25}px` })}
            />
          </g>
        ))}
      </g>
    </g>
  );
}
