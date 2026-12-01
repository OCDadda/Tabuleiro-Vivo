/**
 * Rosto dos robôs da IA. O nível muda o desenho: cabeça de arredondada a
 * angulosa, olhos de redondos a estreitos, boca de sorriso aberto a uma
 * linha reta — quanto mais forte, mais sério.
 */
const STYLE = {
  1: { bg: '#2bb3a3', bg2: '#17796f', accent: '#7ff5e3', radius: 12, eye: '#7ff5e3' },
  2: { bg: '#4a7bd6', bg2: '#23488f', accent: '#9cc4ff', radius: 9, eye: '#9cc4ff' },
  3: { bg: '#6b5fc7', bg2: '#3a2f80', accent: '#ffd36e', radius: 6, eye: '#ffd36e' },
  4: { bg: '#3b404c', bg2: '#16181e', accent: '#ff4d5e', radius: 3, eye: '#ff4d5e' },
} as const;

export function RobotFace({ level }: { level: number }) {
  const l = (Math.min(4, Math.max(1, level)) as 1 | 2 | 3 | 4);
  const s = STYLE[l];
  const id = `rb${l}`;
  const metal = l === 4 ? ['#a9b2c0', '#6c7584'] : ['#f1f4f9', '#bcc6d4'];
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0" stopColor={s.bg} />
          <stop offset="1" stopColor={s.bg2} />
        </radialGradient>
        <linearGradient id={`${id}-m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={metal[0]} />
          <stop offset="1" stopColor={metal[1]} />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-c)`}>
        <rect width="64" height="64" fill={`url(#${id}-bg)`} />
        {/* Ombros e pescoço */}
        <path d="M10 66 C10 54 18 50 32 50 C46 50 54 54 54 66 Z" fill={`url(#${id}-m)`} />
        <rect x="27" y="44" width="10" height="7" rx="1.5" fill={metal[1]} />
        {/* Antena */}
        <line x1="32" y1="15" x2="32" y2="7.5" stroke={metal[1]} strokeWidth="2" strokeLinecap="round" />
        {l === 4 ? (
          <rect x="29.2" y="4" width="5.6" height="5.6" fill={s.accent} transform="rotate(45 32 6.8)" />
        ) : (
          <circle cx="32" cy="6.5" r="3" fill={s.accent} />
        )}
        {/* Orelhas */}
        <rect x="10" y="24" width="5" height="11" rx="2" fill={metal[1]} />
        <rect x="49" y="24" width="5" height="11" rx="2" fill={metal[1]} />
        {/* Cabeça */}
        <rect x="13.5" y="14" width="37" height="31" rx={s.radius} fill={`url(#${id}-m)`} />
        {l >= 3 && <rect x="13.5" y="14" width="37" height="4" rx="1.5" fill={metal[1]} opacity="0.55" />}
        {/* Tela do rosto */}
        <rect x="18.5" y="19.5" width="27" height="20" rx={Math.max(2, s.radius - 4)} fill="#141a24" />
        {/* Olhos */}
        {l === 1 && (
          <>
            <circle cx="25.5" cy="27.5" r="3.4" fill={s.eye} />
            <circle cx="38.5" cy="27.5" r="3.4" fill={s.eye} />
            <circle cx="26.6" cy="26.4" r="1" fill="#fff" />
            <circle cx="39.6" cy="26.4" r="1" fill="#fff" />
          </>
        )}
        {l === 2 && (
          <>
            <circle cx="25.5" cy="27.5" r="2.8" fill={s.eye} />
            <circle cx="38.5" cy="27.5" r="2.8" fill={s.eye} />
          </>
        )}
        {l === 3 && (
          <>
            <rect x="22" y="26" width="7.5" height="3" rx="1.5" fill={s.eye} />
            <rect x="34.5" y="26" width="7.5" height="3" rx="1.5" fill={s.eye} />
          </>
        )}
        {l === 4 && (
          <>
            <path d="M21.5 25 L29.5 27.2 L29.5 29.2 L21.5 28 Z" fill={s.eye} />
            <path d="M42.5 25 L34.5 27.2 L34.5 29.2 L42.5 28 Z" fill={s.eye} />
          </>
        )}
        {/* Boca: o sorriso vai fechando com o nível */}
        <path
          d={l === 1 ? 'M24.5 33 Q32 39 39.5 33' : l === 2 ? 'M25.5 33.8 Q32 37 38.5 33.8' : l === 3 ? 'M26.5 34.5 Q32 35.8 37.5 34.5' : 'M26.5 35 H37.5'}
          fill="none"
          stroke={s.eye}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {l === 4 && <path d="M18.5 39.5 H45.5" stroke={s.accent} strokeWidth="0.8" opacity="0.6" />}
      </g>
    </svg>
  );
}

export function RobotAvatar({ level, size = 48 }: { level: number; size?: number }) {
  return (
    <span className="avatar robot-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <RobotFace level={level} />
    </span>
  );
}
