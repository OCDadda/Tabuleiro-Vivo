/**
 * Retratos originais em SVG, montados a partir de peças simples (pele,
 * cabelo, acessórios, roupa). Para criar um avatar novo, adicione uma
 * entrada em PORTRAITS e um item 'avatar.*' no catálogo.
 */
import { memo } from 'react';

type HairStyle = 'curto' | 'franja' | 'longo' | 'coque' | 'cacheado' | 'careca' | 'rabo' | 'volumoso';
type Extra = 'oculos' | 'barba' | 'bigode' | 'brincos' | 'faixa' | 'sardas' | 'bone' | 'boina' | 'apito';

export interface PortraitConfig {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  shirt: string;
  bg: string;
  accent?: string;
  extras?: Extra[];
}

export const PORTRAITS: Record<string, PortraitConfig> = {
  // Pessoas
  'avatar.p-bia': { skin: '#e0ac85', hair: 'franja', hairColor: '#3b2416', shirt: '#ef7a64', bg: '#f5d7a1', extras: ['sardas', 'brincos'] },
  'avatar.p-caio': { skin: '#8d5a3b', hair: 'volumoso', hairColor: '#1d1410', shirt: '#4b4fa8', bg: '#bfe3d0' },
  'avatar.p-iara': { skin: '#c68a5e', hair: 'longo', hairColor: '#2a1a12', shirt: '#2c9c78', bg: '#ffd9c7', accent: '#5ccfa8', extras: ['faixa'] },
  'avatar.p-teo': { skin: '#f3d2b3', hair: 'cacheado', hairColor: '#c9782a', shirt: '#3e608d', bg: '#d6e4ff', extras: ['sardas', 'oculos'] },
  'avatar.p-lurdes': { skin: '#e0ac85', hair: 'coque', hairColor: '#c9c9d4', shirt: '#a05a8a', bg: '#efe2c6', extras: ['oculos', 'brincos'] },
  'avatar.p-rafa': { skin: '#5c3b28', hair: 'careca', hairColor: '#1d1410', shirt: '#f2b45c', bg: '#cfc4ff', extras: ['barba'] },
  'avatar.p-joao': { skin: '#c68a5e', hair: 'curto', hairColor: '#2a1a12', shirt: '#26304f', bg: '#bde0f5', accent: '#ef5f6b', extras: ['bone'] },
  'avatar.p-mei': { skin: '#f3d2b3', hair: 'rabo', hairColor: '#141018', shirt: '#d85a45', bg: '#e6f2c4' },
  // Treinadores
  'avatar.t-lia': { skin: '#c68a5e', hair: 'cacheado', hairColor: '#3b2416', shirt: '#2c9c78', bg: '#fff1cf', accent: '#f2b45c', extras: ['faixa', 'apito'] },
  'avatar.t-bento': { skin: '#e0ac85', hair: 'careca', hairColor: '#d7d7de', shirt: '#8a5a2b', bg: '#d9ead3', accent: '#3c9c7e', extras: ['bigode', 'bone'] },
  'avatar.t-odete': { skin: '#8d5a3b', hair: 'coque', hairColor: '#e6e6ee', shirt: '#4b4fa8', bg: '#f3d9e6', extras: ['oculos', 'brincos'] },
  'avatar.t-ravi': { skin: '#a8714a', hair: 'curto', hairColor: '#141018', shirt: '#1f1c33', bg: '#ffd36b', accent: '#ef5f6b', extras: ['barba', 'faixa'] },
};

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt))).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

function HairBack({ c }: { c: PortraitConfig }) {
  switch (c.hair) {
    case 'longo':
      return <path d="M28 46 C26 22 40 16 50 16 C60 16 74 22 72 46 L74 78 Q66 76 64 66 L64 48 L36 48 L36 66 Q34 76 26 78 Z" fill={c.hairColor} />;
    case 'volumoso':
      return <circle cx="50" cy="38" r="27" fill={c.hairColor} />;
    case 'coque':
      return <circle cx="50" cy="19" r="9" fill={c.hairColor} />;
    case 'rabo':
      return <path d="M62 30 C80 28 84 50 76 66 C74 54 70 44 62 40 Z" fill={c.hairColor} />;
    default:
      return null;
  }
}

function HairFront({ c }: { c: PortraitConfig }) {
  const h = c.hairColor;
  switch (c.hair) {
    case 'curto':
    case 'coque':
    case 'rabo':
      return <path d="M33 44 C31 28 41 22 51 22 C62 22 70 29 67 44 C64 35 58 31 50 31 C42 31 36 36 33 44 Z" fill={h} />;
    case 'franja':
    case 'longo':
      return <path d="M33 46 C31 26 42 21 51 21 C62 21 70 28 67 46 C62 40 60 34 56 32 C50 38 40 40 33 46 Z" fill={h} />;
    case 'cacheado':
      return (
        <g fill={h}>
          {[
            [35, 38],
            [39, 30],
            [46, 25],
            [54, 25],
            [61, 29],
            [65, 37],
            [33, 45],
            [67, 45],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="6.5" />
          ))}
        </g>
      );
    case 'volumoso':
      return <path d="M34 42 C35 30 43 26 50 26 C57 26 65 30 66 42 C60 35 40 35 34 42 Z" fill={h} />;
    case 'careca':
      return (
        <g fill={h}>
          <path d="M33 46 C33 39 35 36 38 35 L38 48 Z" />
          <path d="M67 46 C67 39 65 36 62 35 L62 48 Z" />
        </g>
      );
  }
}

export const Portrait = memo(function Portrait({ id, className }: { id: string; className?: string }) {
  const c = PORTRAITS[id];
  if (!c) return null;
  const x = new Set(c.extras ?? []);
  const accent = c.accent ?? '#f2b45c';
  const skinShade = shade(c.skin, -22);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <rect width="100" height="100" fill={c.bg} />
      <HairBack c={c} />
      {/* Roupa e pescoço */}
      <path d="M14 100 C16 80 31 71 50 71 C69 71 84 80 86 100 Z" fill={c.shirt} />
      <rect x="44" y="58" width="12" height="15" rx="4" fill={skinShade} />
      <path d="M42 72 L50 80 L58 72" fill="none" stroke={shade(c.shirt, 40)} strokeWidth="2" strokeLinejoin="round" />
      {x.has('apito') && (
        <g>
          <path d="M44 72 Q50 88 56 72" fill="none" stroke={accent} strokeWidth="1.4" />
          <rect x="47" y="84" width="8" height="5" rx="2" fill="#cfd5e2" stroke="#4a5060" strokeWidth="0.8" />
        </g>
      )}
      {/* Rosto */}
      <ellipse cx="33.5" cy="48" rx="3.2" ry="5" fill={skinShade} />
      <ellipse cx="66.5" cy="48" rx="3.2" ry="5" fill={skinShade} />
      <ellipse cx="50" cy="46" rx="17" ry="20" fill={c.skin} />
      {x.has('barba') && <path d="M33 47 C34 66 43 71 50 71 C57 71 66 66 67 47 C64 58 58 61 50 61 C42 61 36 58 33 47 Z" fill={c.hairColor} />}
      <circle cx="42.5" cy="54" r="3" fill="rgba(255,110,110,.22)" />
      <circle cx="57.5" cy="54" r="3" fill="rgba(255,110,110,.22)" />
      {x.has('sardas') && (
        <g fill={shade(c.skin, -55)}>
          <circle cx="41" cy="52" r="0.8" />
          <circle cx="43.5" cy="53.5" r="0.8" />
          <circle cx="59" cy="52" r="0.8" />
          <circle cx="56.5" cy="53.5" r="0.8" />
        </g>
      )}
      <path d="M39 42 Q43 40 46 42" fill="none" stroke={shade(c.hairColor, -10)} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M54 42 Q57 40 61 42" fill="none" stroke={shade(c.hairColor, -10)} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="43" cy="47" r="2.1" fill="#2a2230" />
      <circle cx="57" cy="47" r="2.1" fill="#2a2230" />
      <circle cx="43.7" cy="46.3" r="0.6" fill="#fff" />
      <circle cx="57.7" cy="46.3" r="0.6" fill="#fff" />
      {x.has('bigode') ? (
        <path d="M42 56 C45 52 49 53 50 54 C51 53 55 52 58 56 C54 55 52 56 50 56 C48 56 46 55 42 56 Z" fill={c.hairColor} />
      ) : null}
      <path d="M44.5 57.5 Q50 61.5 55.5 57.5" fill="none" stroke="#6b3a2e" strokeWidth="1.7" strokeLinecap="round" />
      {x.has('oculos') && (
        <g fill="rgba(255,255,255,.18)" stroke="#2a2230" strokeWidth="1.5">
          <circle cx="43" cy="47" r="5.4" />
          <circle cx="57" cy="47" r="5.4" />
          <path d="M48.4 47 L51.6 47" fill="none" />
        </g>
      )}
      <HairFront c={c} />
      {x.has('faixa') && <path d="M33 37 C38 30 62 30 67 37 L67 41 C62 34 38 34 33 41 Z" fill={accent} />}
      {x.has('brincos') && (
        <g fill="#f2c35c">
          <circle cx="33.5" cy="55" r="1.9" />
          <circle cx="66.5" cy="55" r="1.9" />
        </g>
      )}
      {x.has('bone') && (
        <g>
          <path d="M32 38 C32 21 68 21 68 38 Z" fill={accent} />
          <path d="M28 38 Q50 34 74 38 Q50 43 28 38 Z" fill={shade(accent, -35)} />
        </g>
      )}
      {x.has('boina') && (
        <g fill={accent}>
          <path d="M30 35 C30 22 70 20 72 33 C64 29 40 29 30 35 Z" />
          <circle cx="55" cy="21.5" r="2" />
        </g>
      )}
    </svg>
  );
});
