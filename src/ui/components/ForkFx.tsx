/**
 * Efeitos de garfo (cosméticos). Só aparecem quando a detecção encontra uma
 * ameaça dupla real (ver chess/tactics.ts). Unidades = casas.
 * Posição no grupo externo; animação CSS no grupo interno.
 */
import type { Color, Square } from 'chess.js';
import type { CSSProperties } from 'react';
import { squarePos } from './Board';
import { Fissures, Heralds } from './PackFx';
import { ColdGust, Tentacles } from './PackFx2';
import { ArrowVolley, Lanterns, Roots, Scarabs, SpiderWeb } from './PackFx3';

export const FORK_FX_MS: Record<string, number> = {
  'fork.raios': 1600,
  'fork.miras': 1700,
  'fork.talher': 1800,
  'fork.correntes': 1800,
  'fork.choque': 1600,
  'fork.fissuras': 1700,
  'fork.arautos': 1800,
  'fork.gelido': 1600,
  'fork.tentaculos': 1800,
  'fork.raizes': 1800,
  'fork.escaravelhos': 1800,
  'fork.lanternas': 1900,
  'fork.teia': 1900,
  'fork.flechas': 1700,
};

export interface ForkFxData {
  id: number;
  variant: string;
  attacker: Square;
  targets: Square[];
}

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function center(sq: Square, o: Color) {
  const p = squarePos(sq, o);
  return { x: p.x + 0.5, y: p.y + 0.5 };
}

/** Linha em zigue-zague entre dois pontos (raio). */
function zigzag(ax: number, ay: number, bx: number, by: number, seed: number) {
  const n = 7;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const off = i === 0 || i === n ? 0 : (((i + seed) % 2 ? 1 : -1) * (0.08 + ((i * 7 + seed * 3) % 5) * 0.02));
    pts.push(`${(ax + dx * f + px * off).toFixed(3)},${(ay + dy * f + py * off).toFixed(3)}`);
  }
  return pts.join(' ');
}

function Bolts({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      <g transform={`translate(${a.x} ${a.y})`}>
        <circle className="fk-charge" r="0.45" fill="rgba(143,211,255,.25)" stroke="#8fd3ff" strokeWidth="0.05" />
      </g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        const pts = zigzag(a.x, a.y, b.x, b.y, i + fx.id);
        return (
          <g key={t}>
            <g className="fk-bolt" style={v({ animationDelay: `${i * 0.08}s` })} fill="none" strokeLinejoin="round" strokeLinecap="round">
              <polyline points={pts} stroke="#8fd3ff" strokeWidth="0.16" opacity="0.55" />
              <polyline points={pts} stroke="#ffffff" strokeWidth="0.05" />
            </g>
            <g transform={`translate(${b.x} ${b.y})`}>
              <circle className="fk-zap-target" r="0.46" fill="rgba(255,255,255,.2)" stroke="#8fd3ff" strokeWidth="0.06" style={v({ animationDelay: `${0.1 + i * 0.08}s` })} />
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Reticles({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      <g transform={`translate(${a.x} ${a.y})`}>
        <circle className="fk-pulse" r="0.46" fill="none" stroke="#ef5f6b" strokeWidth="0.06" />
      </g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={t} transform={`translate(${b.x} ${b.y})`}>
            <g className="fk-reticle" style={v({ animationDelay: `${i * 0.12}s` })} fill="none" stroke="#ef5f6b" strokeWidth="0.05" strokeLinecap="round">
              <circle r="0.4" />
              <circle r="0.06" fill="#ef5f6b" />
              <line x1="0" y1="-0.52" x2="0" y2="-0.28" />
              <line x1="0" y1="0.28" x2="0" y2="0.52" />
              <line x1="-0.52" y1="0" x2="-0.28" y2="0" />
              <line x1="0.28" y1="0" x2="0.52" y2="0" />
            </g>
            <g transform="translate(0.33 -0.33)">
              <g className="fk-badge" style={v({ animationDelay: `${0.35 + i * 0.12}s` })}>
                <circle r="0.15" fill="#ef5f6b" stroke="#ffffff" strokeWidth="0.03" />
                <text y="0.075" textAnchor="middle" fontSize="0.22" fontWeight="800" fill="#ffffff" fontFamily="Outfit, system-ui, sans-serif">
                  !
                </text>
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Cutlery({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  // O garfo aparece acima da peça (ou abaixo, se ela estiver na fileira de cima).
  const fy = a.y < 1.2 ? a.y + 0.75 : a.y - 0.75;
  return (
    <g>
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <line
            key={t}
            className="fk-gold-line"
            x1={a.x}
            y1={fy}
            x2={b.x}
            y2={b.y}
            stroke="#f2c35c"
            strokeWidth="0.06"
            strokeDasharray="0.15 0.09"
            strokeLinecap="round"
            style={v({ animationDelay: `${0.35 + i * 0.1}s` })}
          />
        );
      })}
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={`r-${t}`} transform={`translate(${b.x} ${b.y})`}>
            <circle className="fk-gold-ring" r="0.44" fill="rgba(242,195,92,.18)" stroke="#f2c35c" strokeWidth="0.06" style={v({ animationDelay: `${0.45 + i * 0.1}s` })} />
          </g>
        );
      })}
      <g transform={`translate(${a.x} ${fy})`}>
        <g className="fk-cutlery">
          {[-0.18, -0.06, 0.06, 0.18].map((x) => (
            <rect key={x} x={x - 0.03} y="-0.46" width="0.06" height="0.34" rx="0.03" fill="#e4e8f2" stroke="#4a5060" strokeWidth="0.025" />
          ))}
          <rect x="-0.22" y="-0.16" width="0.44" height="0.14" rx="0.07" fill="#e4e8f2" stroke="#4a5060" strokeWidth="0.025" />
          <rect x="-0.045" y="-0.04" width="0.09" height="0.5" rx="0.045" fill="#f2c35c" stroke="#7a4a12" strokeWidth="0.025" />
        </g>
      </g>
    </g>
  );
}

function Chains({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  return (
    <g>
      {fx.targets.map((t, ti) => {
        const b = center(t, o);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        const n = Math.max(3, Math.floor((len - 0.5) / 0.16));
        return (
          <g key={t}>
            {Array.from({ length: n }, (_, i) => {
              const f = (0.25 + i * 0.16) / len;
              return (
                <g key={i} transform={`translate(${a.x + dx * f} ${a.y + dy * f}) rotate(${ang + (i % 2 ? 0 : 0)})`}>
                  <ellipse
                    className="fk-link"
                    rx="0.1"
                    ry={i % 2 ? 0.035 : 0.055}
                    fill="none"
                    stroke={i % 2 ? '#9aa0b4' : '#c9ced9'}
                    strokeWidth="0.035"
                    style={v({ animationDelay: `${ti * 0.1 + i * 0.03}s` })}
                  />
                </g>
              );
            })}
            <g transform={`translate(${b.x + 0.28} ${b.y - 0.26})`}>
              <g className="fk-lock" style={v({ animationDelay: `${0.35 + ti * 0.1 + n * 0.03}s` })}>
                <path d="M-0.08 -0.02 L-0.08 -0.1 A0.08 0.08 0 0 1 0.08 -0.1 L0.08 -0.02" fill="none" stroke="#9aa0b4" strokeWidth="0.04" />
                <rect x="-0.12" y="-0.03" width="0.24" height="0.18" rx="0.03" fill="#f2c35c" stroke="#7a4a12" strokeWidth="0.025" />
                <circle cx="0" cy="0.05" r="0.025" fill="#7a4a12" />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Shockwave({ fx, o }: { fx: ForkFxData; o: Color }) {
  const a = center(fx.attacker, o);
  const reach = Math.max(...fx.targets.map((t) => Math.hypot(center(t, o).x - a.x, center(t, o).y - a.y))) + 0.3;
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${a.x} ${a.y})`}>
          <circle className="fk-wave" r="0.3" fill="none" stroke="rgba(242,180,92,.85)" strokeWidth="0.07" style={v({ '--reach': `${reach}px`, animationDelay: `${i * 0.18}s` })} />
        </g>
      ))}
      {fx.targets.map((t, i) => {
        const b = center(t, o);
        return (
          <g key={t} transform={`translate(${b.x} ${b.y})`}>
            <g className="fk-shake" style={v({ animationDelay: `${0.3 + i * 0.06}s` })}>
              <circle r="0.45" fill="rgba(239,95,107,.28)" stroke="#ef5f6b" strokeWidth="0.06" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

const RENDERERS: Record<string, (p: { fx: ForkFxData; o: Color }) => JSX.Element> = {
  'fork.raios': Bolts,
  'fork.miras': Reticles,
  'fork.talher': Cutlery,
  'fork.correntes': Chains,
  'fork.choque': Shockwave,
  'fork.fissuras': Fissures,
  'fork.arautos': Heralds,
  'fork.gelido': ColdGust,
  'fork.tentaculos': Tentacles,
  'fork.raizes': Roots,
  'fork.escaravelhos': Scarabs,
  'fork.lanternas': Lanterns,
  'fork.teia': SpiderWeb,
  'fork.flechas': ArrowVolley,
};

export function ForkEffect({ fx, o }: { fx: ForkFxData; o: Color }) {
  const R = RENDERERS[fx.variant];
  return R ? <R fx={fx} o={o} /> : null;
}
