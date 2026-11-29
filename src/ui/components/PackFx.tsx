/**
 * Efeitos dos pacotes temáticos (Vulcão e Corte Real). Mesmas regras dos
 * outros efeitos: unidades = casas; posição no grupo externo e animação CSS
 * no grupo interno. Os registros de cada tipo (MoveFx, CaptureFx, ForkFx,
 * MateFx) importam estes renderizadores.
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

/** Pseudoaleatório estável (mesmo efeito → mesmo desenho). */
function rand(seed: number) {
  const x = Math.sin(seed * 999.7) * 43758.5453;
  return x - Math.floor(x);
}

function crackLine(ax: number, ay: number, bx: number, by: number, seed: number, n = 8, amp = 0.11) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const off = i === 0 || i === n ? 0 : (rand(seed + i) - 0.5) * 2 * amp;
    pts.push(`${(ax + dx * f + px * off).toFixed(3)},${(ay + dy * f + py * off).toFixed(3)}`);
  }
  return pts.join(' ');
}

/* =============================================================== VULCÃO === */

/** Movimento: filete de lava que esfria e solta brasas. */
export function LavaTrail({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  const pts = crackLine(a.x, a.y + 0.3, b.x, b.y + 0.3, fx.id, 9, 0.06);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const embers = Math.max(3, Math.round(len * 3));
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polyline className="pk-lava-glow" points={pts} pathLength={1} stroke="rgba(255,110,20,.55)" strokeWidth="0.26" />
      <polyline className="pk-lava-core" points={pts} pathLength={1} strokeWidth="0.1" />
      {Array.from({ length: embers }, (_, i) => {
        const f = (i + 0.5) / embers;
        return (
          <g key={i} transform={`translate(${a.x + (b.x - a.x) * f} ${a.y + 0.3 + (b.y - a.y) * f})`}>
            <circle
              className="pk-ember"
              r={0.035 + rand(fx.id + i) * 0.03}
              fill={i % 2 ? '#ffd36b' : '#ff8a3d'}
              style={v({ animationDelay: `${0.15 + f * 0.35}s`, '--dx': `${(rand(fx.id * 3 + i) - 0.5) * 0.4}px` })}
            />
          </g>
        );
      })}
    </g>
  );
}

/** Peça fantasma ocupando a casa (espaço 0–100 dentro do grupo escalado). */
function ghostBody(fx: CaptureFxData) {
  if (!fx.piece || !fx.color) return null;
  return renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado');
}

/** Captura: a casa racha, a lava sobe e a peça afunda. */
export function Eruption({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = ghostBody(fx);
  const blobs = [
    [-0.75, -1.05],
    [0.7, -1.15],
    [-0.35, -1.45],
    [0.4, -1.4],
    [-0.95, -0.55],
    [0.95, -0.6],
  ];
  return (
    <>
      <defs>
        <clipPath id={`pk-sink-${fx.id}`}>
          <rect x="-10" y="-40" width="120" height="122" />
        </clipPath>
        <radialGradient id={`pk-pool-${fx.id}`}>
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset="0.35" stopColor="#ffb347" />
          <stop offset="0.75" stopColor="#ff5a14" />
          <stop offset="1" stopColor="rgba(120,20,0,0)" />
        </radialGradient>
      </defs>
      {/* rachaduras */}
      <g transform={`translate(${x + 0.5} ${y + 0.78})`}>
        <g className="pk-crack" fill="none" stroke="#ff7a1a" strokeWidth="0.045" strokeLinecap="round">
          <polyline points={crackLine(0, 0, -0.42, -0.12, fx.id, 4, 0.05)} />
          <polyline points={crackLine(0, 0, 0.44, -0.08, fx.id + 3, 4, 0.05)} />
          <polyline points={crackLine(0, 0, 0.1, 0.18, fx.id + 7, 3, 0.04)} />
        </g>
      </g>
      {/* peça afundando */}
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g clipPath={`url(#pk-sink-${fx.id})`}>
            <g className="pk-sink">{body}</g>
          </g>
        </g>
      )}
      {/* poça de lava por cima da base */}
      <g transform={`translate(${x + 0.5} ${y + 0.82})`}>
        <ellipse className="pk-pool" rx="0.46" ry="0.15" fill={`url(#pk-pool-${fx.id})`} />
      </g>
      {/* respingos */}
      <g transform={`translate(${x + 0.5} ${y + 0.72})`}>
        {blobs.map(([dx, dy], i) => (
          <circle
            key={i}
            className="pk-blob"
            r={0.06 + (i % 3) * 0.02}
            fill={i % 2 ? '#ffb347' : '#ff5a14'}
            style={v({ '--dx': `${dx * 0.6}px`, '--dy': `${dy * 0.6}px`, animationDelay: `${0.25 + i * 0.04}s` })}
          />
        ))}
      </g>
      {/* fumaça */}
      <g transform={`translate(${x + 0.5} ${y + 0.45})`}>
        {[-0.15, 0.1].map((dx, i) => (
          <g key={i} transform={`translate(${dx} 0)`}>
            <circle className="pk-smoke" r={0.16 + i * 0.04} fill="rgba(90,80,80,.55)" style={v({ animationDelay: `${0.55 + i * 0.12}s` })} />
          </g>
        ))}
      </g>
    </>
  );
}

/** Garfo: rachaduras incandescentes correm até cada alvo. */
export function Fissures({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g transform={`translate(${a.x} ${a.y + 0.25})`}>
        <ellipse className="pk-heat" rx="0.45" ry="0.18" fill="rgba(255,100,20,.45)" />
      </g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const pts = crackLine(a.x, a.y + 0.25, b.x, b.y + 0.25, fx.id + i * 13, 10, 0.1);
        return (
          <g key={t}>
            <polyline className="pk-fissure" points={pts} pathLength={1} stroke="rgba(255,90,10,.5)" strokeWidth="0.2" style={v({ animationDelay: `${i * 0.12}s, ${1.2 + i * 0.12}s` })} />
            <polyline className="pk-fissure" points={pts} pathLength={1} stroke="#ffd36b" strokeWidth="0.06" style={v({ animationDelay: `${i * 0.12}s, ${1.2 + i * 0.12}s` })} />
            <g transform={`translate(${b.x} ${b.y + 0.28})`}>
              <ellipse className="pk-target-pool" rx="0.42" ry="0.14" fill="rgba(255,110,20,.5)" stroke="#ffb347" strokeWidth="0.04" style={v({ animationDelay: `${0.55 + i * 0.12}s` })} />
            </g>
            {[0, 1, 2].map((k) => (
              <g key={k} transform={`translate(${b.x + (k - 1) * 0.22} ${b.y + 0.25})`}>
                <circle className="pk-ember" r="0.04" fill="#ffd36b" style={v({ animationDelay: `${0.7 + i * 0.12 + k * 0.08}s`, '--dx': `${(k - 1) * 0.12}px` })} />
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: um vulcão nasce na casa do rei e entra em erupção. */
export function Volcano({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  const baseY = k.y + 0.48;
  // Perto da borda de cima não há espaço para o jato subir: ele encolhe e a lava escorre para baixo.
  const room = baseY - 0.62;
  const jetScale = Math.max(0.35, Math.min(1, room / 0.95));
  const up = room > 1.2;
  const debris = Array.from({ length: 10 }, (_, i) => {
    const ang = (up ? -Math.PI / 2 : Math.PI / 2) + (rand(fx.id + i) - 0.5) * (up ? 1.6 : 2.4);
    const dist = 0.9 + rand(fx.id * 7 + i) * 1.1;
    return { dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, delay: 0.9 + i * 0.07, big: i % 3 === 0 };
  });
  return (
    <g>
      {/* cone */}
      <g transform={`translate(${k.x} ${baseY})`}>
        <g className="pk-cone">
          <path d="M-0.55 0 L-0.16 -0.62 Q0 -0.7 0.16 -0.62 L0.55 0 Z" fill="#3a2420" stroke="#160c0a" strokeWidth="0.03" />
          <path d="M-0.16 -0.62 Q0 -0.7 0.16 -0.62 L0.1 -0.5 Q0 -0.44 -0.1 -0.5 Z" fill="#ff7a1a" />
          <path d="M-0.06 -0.52 L-0.12 -0.3 L-0.04 -0.18 L-0.1 0" fill="none" stroke="#ff8a3d" strokeWidth="0.035" />
          <path d="M0.07 -0.5 L0.15 -0.26 L0.22 0" fill="none" stroke="#ff8a3d" strokeWidth="0.03" />
        </g>
      </g>
      {/* jato de lava */}
      <g transform={`translate(${k.x} ${baseY - 0.62}) scale(${jetScale})`}>
        <g className="pk-jet">
          <path d="M-0.12 0 C-0.2 -0.35 -0.05 -0.6 0 -0.95 C0.05 -0.6 0.2 -0.35 0.12 0 Z" fill="#ff7a1a" />
          <path d="M-0.06 0 C-0.1 -0.25 -0.02 -0.45 0 -0.7 C0.02 -0.45 0.1 -0.25 0.06 0 Z" fill="#ffd36b" />
        </g>
      </g>
      {/* lava e rochas voando */}
      <g transform={`translate(${k.x} ${baseY - 0.7})`}>
        {debris.map((d, i) => (
          <circle
            key={i}
            className="pk-debris"
            r={d.big ? 0.08 : 0.05}
            fill={d.big ? '#3a2420' : i % 2 ? '#ffb347' : '#ff5a14'}
            style={v({ '--dx': `${d.dx}px`, '--dy': `${d.dy}px`, animationDelay: `${d.delay}s` })}
          />
        ))}
      </g>
      {/* nuvem de cinzas */}
      <g transform={`translate(${k.x} ${Math.max(0.3, baseY - 1)})`}>
        {(up ? [-0.3, 0, 0.3] : [-0.75, 0.75]).map((dx, i) => (
          <g key={i} transform={`translate(${dx} ${up ? -Math.abs(dx) * 0.4 : 0.2})`}>
            <circle className="pk-ash" r={0.28 - Math.abs(dx) * 0.2} fill="rgba(70,60,62,.7)" style={v({ animationDelay: `${1.1 + i * 0.12}s` })} />
          </g>
        ))}
      </g>
    </g>
  );
}

/* ========================================================== CORTE REAL === */

/** Movimento: um tapete vermelho se desenrola no caminho. */
export function Carpet({ fx, o }: { fx: MoveFxData; o: Color }) {
  const a = center(fx.from, o);
  const b = center(fx.to, o);
  // Para antes da casa de destino, para não cobrir a peça que chega.
  const len = Math.max(0.3, Math.hypot(b.x - a.x, b.y - a.y) - 0.38);
  const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${a.x} ${a.y}) rotate(${ang})`} opacity="0.85">
      <g className="pk-carpet">
        <rect x="0" y="-0.2" width={len} height="0.4" fill="#a8262f" />
        <path d={`M0 -0.15 H${len} M0 0.15 H${len}`} stroke="#e0b04a" strokeWidth="0.035" />
        <path d={`M0 -0.2 H${len} M0 0.2 H${len}`} stroke="#5e1218" strokeWidth="0.02" />
      </g>
      <g className="pk-carpet-roll" style={v({ '--len': `${len}px` })}>
        <rect x="-0.07" y="-0.22" width="0.14" height="0.44" rx="0.07" fill="#c2313b" stroke="#5e1218" strokeWidth="0.02" />
      </g>
    </g>
  );
}

/** Captura: um alçapão se abre e a peça cai. */
export function Trapdoor({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const body = ghostBody(fx);
  return (
    <>
      <g transform={`translate(${x + 0.5} ${y + 0.55})`}>
        <g className="pk-hole">
          <rect x="-0.4" y="-0.36" width="0.8" height="0.72" rx="0.04" fill="#120c08" stroke="#5a3d24" strokeWidth="0.05" />
          <path d="M-0.4 -0.1 H0.4 M-0.4 0.14 H0.4" stroke="#2a1d14" strokeWidth="0.03" />
        </g>
      </g>
      {body && (
        <g transform={`translate(${x} ${y}) scale(0.01)`}>
          <g className="pk-fall">{body}</g>
        </g>
      )}
      {/* portinholas (abrem e fecham) */}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${x + 0.5 + side * 0.4} ${y + 0.55})`}>
          <g className="pk-door" style={v({ '--side': side })}>
            <rect x={side < 0 ? 0 : -0.4} y="-0.36" width="0.4" height="0.72" fill="#8a5a2b" stroke="#4a2e16" strokeWidth="0.03" />
            <path d={side < 0 ? 'M0.05 -0.3 V0.3 M0.2 -0.3 V0.3 M0.35 -0.3 V0.3' : 'M-0.05 -0.3 V0.3 M-0.2 -0.3 V0.3 M-0.35 -0.3 V0.3'} stroke="#6e451f" strokeWidth="0.02" />
            <circle cx={side < 0 ? 0.33 : -0.33} cy="0" r="0.03" fill="#d6a335" />
          </g>
        </g>
      ))}
    </>
  );
}

const TRUMPET = 'M0 -0.03 H0.34 L0.5 -0.12 V0.12 L0.34 0.03 H0 Z';
const NOTE = 'M0 0 m-0.06 0 a0.06 0.045 -20 1 0 0.12 0 a0.06 0.045 -20 1 0 -0.12 0 M0.055 -0.01 V-0.24 Q0.12 -0.2 0.14 -0.13';

/** Garfo: arautos tocam e as notas voam até os alvos. */
export function Heralds({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${a.x + side * 0.12} ${a.y - 0.38}) scale(${side} 1)`}>
          <g className="pk-trumpet">
            <path d={TRUMPET} fill="#e0b04a" stroke="#7a4a12" strokeWidth="0.02" />
            <path d="M0.12 0.03 V0.2 L0.3 0.2 V0.03" fill="#a8262f" stroke="#5e1218" strokeWidth="0.015" />
          </g>
        </g>
      ))}
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={t}>
            {[0, 1, 2].map((n) => (
              <g key={n} transform={`translate(${a.x} ${a.y - 0.45})`}>
                <path
                  className="pk-note"
                  d={NOTE}
                  fill="#2a1d14"
                  stroke="#2a1d14"
                  strokeWidth="0.025"
                  style={v({ '--dx': `${b.x - a.x}px`, '--dy': `${b.y - a.y + 0.45}px`, animationDelay: `${0.35 + n * 0.16 + i * 0.1}s` })}
                />
              </g>
            ))}
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="pk-halo" r="0.45" fill="none" stroke="#e0b04a" strokeWidth="0.05" strokeDasharray="0.12 0.07" style={v({ animationDelay: `${0.85 + i * 0.1}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Xeque-mate: estandartes e trombetas saúdam o vencedor. */
export function Fanfare({ fx, o }: { fx: MateFxData; o: Color }) {
  const m = center(fx.mating, o);
  const cloth = fx.winner === 'w' ? '#a8262f' : '#5b3b8c';
  const emblem = fx.winner === 'w' ? '#f4ead8' : '#c3c8da';
  // Estandartes nas laterais da peça vencedora, sem sair do tabuleiro.
  const sides = [-1, 1].map((s) => Math.min(7.6, Math.max(0.4, m.x + s * 0.95)));
  const top = Math.max(0.1, m.y - 1.6);
  return (
    <g>
      {sides.map((bx, i) => (
        <g key={i} transform={`translate(${bx} ${top})`}>
          <line x1="-0.32" y1="0" x2="0.32" y2="0" stroke="#7a4a12" strokeWidth="0.05" strokeLinecap="round" />
          <g className="pk-banner" style={v({ animationDelay: `${0.2 + i * 0.15}s` })}>
            <path d="M-0.26 0 H0.26 V1.05 L0 0.85 L-0.26 1.05 Z" fill={cloth} stroke="#3b1418" strokeWidth="0.025" />
            <path d="M-0.26 0.08 H0.26" stroke="#e0b04a" strokeWidth="0.04" />
            <path d="M0 0.3 L0.1 0.48 L0 0.66 L-0.1 0.48 Z" fill={emblem} />
          </g>
        </g>
      ))}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${m.x + side * 0.2} ${Math.max(0.3, m.y - 0.55)}) scale(${side} 1) rotate(-25)`}>
          <g className="pk-trumpet pk-trumpet-late">
            <path d={TRUMPET} fill="#e0b04a" stroke="#7a4a12" strokeWidth="0.02" />
          </g>
        </g>
      ))}
      {Array.from({ length: 8 }, (_, i) => {
        const ang = (i / 8) * Math.PI * 2;
        return (
          <g key={i} transform={`translate(${m.x} ${m.y - 0.2})`}>
            <path
              className="pk-sparkle"
              d="M0 -0.09 L0.025 -0.025 L0.09 0 L0.025 0.025 L0 0.09 L-0.025 0.025 L-0.09 0 L-0.025 -0.025 Z"
              fill="#ffe59a"
              style={v({ '--dx': `${Math.cos(ang) * 0.85}px`, '--dy': `${Math.sin(ang) * 0.85}px`, animationDelay: `${0.9 + (i % 3) * 0.08}s` })}
            />
          </g>
        );
      })}
    </g>
  );
}
