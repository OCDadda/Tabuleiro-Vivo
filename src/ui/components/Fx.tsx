/**
 * Camada de efeitos sobre o tabuleiro. Cada efeito é curto, não bloqueia
 * cliques (pointer-events: none) e é calculado a partir do lance real.
 * Para adicionar um efeito: crie um novo `kind` em FxItem e desenhe-o em FxShape.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { squarePos } from './Board';
import { MUZZLE_X, REACH, WEAPONS } from './Weapons';
import { CaptureDefs, SPECIAL_CAPTURES, SpecialCapture } from './CaptureFx';
import { MOVE_FX_MS, MoveEffect } from './MoveFx';
import { MateDefs, MateEffect, mateStyle } from './MateFx';
import { FORK_FX_MS, ForkEffect } from './ForkFx';

export type FxItem =
  | { kind: 'capture'; square: Square; variant: string; piece?: PieceSymbol; color?: Color; from?: Square; set?: string }
  | { kind: 'trail'; from: Square; to: Square }
  | { kind: 'fork'; attacker: Square; targets: Square[]; variant?: string }
  | { kind: 'castle'; kingFrom: Square; kingTo: Square; rookFrom: Square; rookTo: Square }
  | { kind: 'promotion'; square: Square }
  | { kind: 'mateRing'; square: Square }
  | { kind: 'mateFx'; variant: string; king: Square; mating: Square; winner: Color }
  | { kind: 'moveFx'; variant: string; from: Square; to: Square; piece?: PieceSymbol; color?: Color; set?: string }
  | { kind: 'threat'; attacker: Square; king: Square; piece: PieceSymbol; mate?: boolean };

type Active = FxItem & { id: number; until: number; dur: number };

export const FX_DURATION: Record<FxItem['kind'], number> = {
  capture: 520,
  trail: 420,
  fork: 1500,
  castle: 700,
  promotion: 900,
  mateRing: 2200,
  mateFx: 2600,
  threat: 1500,
  moveFx: 700,
};

function durationOf(f: FxItem): number {
  if (f.kind === 'threat' && f.mate) return 2300;
  if (f.kind === 'moveFx') return MOVE_FX_MS[f.variant] ?? 700;
  if (f.kind === 'mateFx') return mateStyle(f.variant).fxMs ?? 2600;
  if (f.kind === 'fork' && f.variant && FORK_FX_MS[f.variant]) return FORK_FX_MS[f.variant];
  if (f.kind === 'capture' && SPECIAL_CAPTURES[f.variant]) return SPECIAL_CAPTURES[f.variant];
  return FX_DURATION[f.kind];
}

export function useFxQueue(enabled: boolean, speed: 'normal' | 'fast') {
  const [items, setItems] = useState<Active[]>([]);
  const seq = useRef(0);
  const factor = speed === 'fast' ? 0.6 : 1;

  const push = useCallback(
    (fx: FxItem[]) => {
      if (!enabled || fx.length === 0) return;
      const now = performance.now();
      setItems((cur) => [
        ...cur.filter((c) => c.until > now),
        ...fx.map((f) => {
          const dur = durationOf(f) * factor;
          return { ...f, id: ++seq.current, until: now + dur, dur };
        }),
      ]);
    },
    [enabled, factor],
  );

  const clear = useCallback(() => setItems([]), []);

  useEffect(() => {
    if (items.length === 0) return;
    const next = Math.min(...items.map((i) => i.until)) - performance.now();
    const t = setTimeout(() => setItems((cur) => cur.filter((c) => c.until > performance.now() + 5)), Math.max(16, next));
    return () => clearTimeout(t);
  }, [items]);

  return { items, push, clear };
}

function center(sq: Square, o: Color) {
  const { x, y } = squarePos(sq, o);
  return { cx: x + 0.5, cy: y + 0.5 };
}

function FxShape({ fx, o }: { fx: Active; o: Color }) {
  switch (fx.kind) {
    case 'capture': {
      if (SPECIAL_CAPTURES[fx.variant]) return <SpecialCapture fx={fx} o={o} />;
      const { cx, cy } = center(fx.square, o);
      const n = fx.variant === 'capture.poeira' ? 6 : 9;
      return (
        <g className={`fx-capture ${fx.variant.replace('capture.', 'v-')}`} transform={`translate(${cx} ${cy})`}>
          <circle className="ring" r="0.32" />
          {Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            return (
              <circle
                key={i}
                className="bit"
                r={fx.variant === 'capture.petalas' ? 0.07 : 0.045}
                style={{ '--dx': `${Math.cos(a) * 0.42}px`, '--dy': `${Math.sin(a) * 0.42}px` } as React.CSSProperties}
              />
            );
          })}
        </g>
      );
    }
    case 'trail': {
      const a = center(fx.from, o);
      const b = center(fx.to, o);
      return <line className="fx-trail" x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy} />;
    }
    case 'fork': {
      if (fx.variant && FORK_FX_MS[fx.variant]) return <ForkEffect fx={{ ...fx, variant: fx.variant }} o={o} />;
      const a = center(fx.attacker, o);
      return (
        <g className="fx-fork">
          {fx.targets.map((t) => {
            const b = center(t, o);
            return (
              <g key={t}>
                <line x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy} />
                <circle className="target" cx={b.cx} cy={b.cy} r="0.44" />
              </g>
            );
          })}
          <circle className="origin" cx={a.cx} cy={a.cy} r="0.46" />
        </g>
      );
    }
    case 'castle': {
      const k1 = center(fx.kingFrom, o);
      const k2 = center(fx.kingTo, o);
      const r1 = center(fx.rookFrom, o);
      const r2 = center(fx.rookTo, o);
      const lift = o === 'w' ? (k1.cy > 4 ? -0.8 : 0.8) : k1.cy > 4 ? -0.8 : 0.8;
      return (
        <g className="fx-castle">
          <path d={`M${k1.cx} ${k1.cy} Q${(k1.cx + k2.cx) / 2} ${k1.cy + lift} ${k2.cx} ${k2.cy}`} />
          <path d={`M${r1.cx} ${r1.cy} Q${(r1.cx + r2.cx) / 2} ${r1.cy - lift} ${r2.cx} ${r2.cy}`} />
        </g>
      );
    }
    case 'promotion': {
      const { cx, cy } = center(fx.square, o);
      return (
        <g className="fx-promo" transform={`translate(${cx} ${cy})`}>
          <circle r="0.5" />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1="-0.55" x2="0" y2="-0.75" transform={`rotate(${i * 45})`} />
          ))}
        </g>
      );
    }
    case 'moveFx':
      return <MoveEffect fx={fx} o={o} />;
    case 'threat':
      return <Threat fx={fx} o={o} />;
    case 'mateFx':
      return <MateEffect fx={fx} o={o} />;
    case 'mateRing': {
      const { cx, cy } = center(fx.square, o);
      return <circle className="fx-mate-ring" cx={cx} cy={cy} r="0.48" />;
    }
  }
}

/** A peça que ameaça saca a arma e mira no rei (ver Weapons.tsx). */
function Threat({ fx, o }: { fx: Extract<Active, { kind: 'threat' }>; o: Color }) {
  const weapon = WEAPONS[fx.piece];
  if (!weapon) return null;
  const a = center(fx.attacker, o);
  const k = center(fx.king, o);
  const dx = k.cx - a.cx;
  const dy = k.cy - a.cy;
  const dist = Math.hypot(dx, dy);
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Mantém a arma "de pé" (luneta para cima) quando mira para a esquerda.
  const flip = dx < -0.01;
  // A arma é segurada ao lado da peça e mira na borda do rei; perto dele, ela recua e encolhe.
  const reach = REACH[fx.piece] ?? 1;
  const side = 0.32;
  const fit = (gx: number) => (Math.hypot(dist - gx, side) - 0.32) / reach;
  const gx = fit(0) < 1.15 ? -0.28 : 0;
  const scale = Math.min(1.45, Math.max(0.8, fit(gx)));
  const toKing = Math.hypot(dist - gx, side);
  const aim = (Math.atan2(-side, dist - gx) * 180) / Math.PI;
  const muzzle = MUZZLE_X[fx.piece] !== undefined ? MUZZLE_X[fx.piece]! * scale : undefined;
  return (
    <g
      className={`fx-threat motion-${weapon.motion} ${fx.mate ? 'is-mate' : ''}`}
      style={{ '--dur': `${fx.dur}ms` } as React.CSSProperties}
      transform={`translate(${a.cx} ${a.cy}) rotate(${deg})${flip ? ' scale(1 -1)' : ''}`}
    >
      <g transform={`translate(${gx} ${side}) rotate(${aim})`}>
        {fx.piece === 'b' && muzzle !== undefined && (
          <g className="wpn-laser">
            <line x1={muzzle} y1={0} x2={toKing} y2={0} />
            <circle cx={toKing} cy={0} r="0.07" />
          </g>
        )}
        <g transform={`scale(${scale})`}>
          <g className="wpn">{weapon.draw()}</g>
        </g>
      </g>
    </g>
  );
}

export function FxLayer({ items, orientation }: { items: Active[]; orientation: Color }) {
  return (
    <svg className="fx-layer" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
      <CaptureDefs />
      <defs>
        <MateDefs />
      </defs>
      {items.map((fx) => (
        <FxShape key={fx.id} fx={fx} o={orientation} />
      ))}
    </svg>
  );
}

/** Rótulo breve no topo do tabuleiro ("Garfo!", "Xeque!"). Também é lido por leitores de tela. */
export function useCallout() {
  const [callout, setCallout] = useState<CalloutState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback((text: string, tone = 'info', ms = 1400, avoid: Square[] = []) => {
    clearTimeout(timer.current);
    setCallout({ text, tone, id: Date.now(), avoid });
    timer.current = setTimeout(() => setCallout(null), ms);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { callout, show, hide: () => setCallout(null) };
}

type CalloutState = { text: string; tone: string; id: number; avoid: Square[] };

/** O rótulo vai para onde não cobre o rei nem as peças envolvidas no lance. */
function calloutPlace(avoid: Square[], o: Color): 'top' | 'bottom' | 'middle' {
  const rows = avoid.map((s) => squarePos(s, o).y);
  if (!rows.some((y) => y <= 1)) return 'top';
  if (!rows.some((y) => y >= 6)) return 'bottom';
  return 'middle';
}

export function Callout({ callout, orientation = 'w' }: { callout: CalloutState | null; orientation?: Color }) {
  const place = callout ? calloutPlace(callout.avoid, orientation) : 'top';
  return (
    <div className={`callout-slot place-${place}`} aria-live="assertive">
      {callout && (
        <div key={callout.id} className={`callout tone-${callout.tone}`}>
          {callout.text}
        </div>
      )}
    </div>
  );
}
