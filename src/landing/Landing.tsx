/**
 * Landing 3D da tela inicial. O texto é HTML de verdade (acessível, traduzível);
 * o canvas fica atrás. O motor 3D (Three.js + pós-processamento) é baixado só
 * aqui, por import dinâmico — a partida e as outras telas não carregam nada disso.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Stage, Quality } from './engine/stage';
import { useStore } from '../state/store';
import { t } from '../i18n';
import { paletteFor } from './engine/palettes';
import './landing.css';

function pickQuality(): Quality {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = innerWidth < 900;
  const weak = (nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 8) < 4 || nav.connection?.saveData;
  return coarse || small || weak ? 'low' : 'high';
}

function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

export function Landing({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { reducedMotion, equipped } = useStore();
  const stageRef = useRef<Stage | null>(null);
  const accent = paletteFor(equipped.board).accent;
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0.05);
  const [step, setStep] = useState('motor');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(() => typeof window !== 'undefined' && !webglOk());

  useEffect(() => {
    if (failed) return;
    let stage: Stage | null = null;
    let cancelled = false;
    const section = sectionRef.current!;
    const canvas = canvasRef.current!;
    const report = (p: number, label: string) => {
      if (cancelled) return;
      setProgress(p);
      setStep(label);
    };

    (async () => {
      report(0.1, 'motor');
      const { Stage } = await import('./engine/stage');
      if (cancelled) return;
      report(0.4, 'motor');
      stage = new Stage({ canvas, quality: pickQuality(), still: reducedMotion, onProgress: report, boardId: equipped.board });
      stageRef.current = stage;
      await stage.build();
      if (cancelled) return stage.dispose();
      setReady(true);
      stage.start();
    })().catch((e) => {
      console.warn('[landing] 3D indisponível:', e);
      if (!cancelled) setFailed(true);
    });

    const io = new IntersectionObserver(([entry]) => stage?.setVisible(entry.isIntersecting), { threshold: 0 });
    io.observe(section);
    const ro = new ResizeObserver(() => stage?.resize());
    ro.observe(canvas);
    const onVis = () => stage?.sync();
    document.addEventListener('visibilitychange', onVis);

    // Ponteiro: parallax e hover das peças. No toque, um tap acende a peça por um instante.
    let tapTimer = 0;
    const norm = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1] as const;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const [x, y] = norm(e);
      stage?.setPointer(x, y);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const [x, y] = norm(e);
      stage?.setPointer(x, y, false);
      clearTimeout(tapTimer);
      tapTimer = window.setTimeout(() => stage?.clearPointer(), 1800);
    };
    const onLeave = () => stage?.clearPointer();
    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerdown', onDown, { passive: true });
    section.addEventListener('pointerleave', onLeave);

    return () => {
      cancelled = true;
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerdown', onDown);
      section.removeEventListener('pointerleave', onLeave);
      clearTimeout(tapTimer);
      stage?.dispose();
      stageRef.current = null;
    };
  }, [failed, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stageRef.current?.setBoard(equipped.board), [equipped.board]);

  if (failed) return <>{fallback}</>;

  const pct = Math.round(progress * 100);
  return (
    <section ref={sectionRef} className={`lx ${ready ? 'is-ready' : ''}`} aria-labelledby="lx-title" style={{ '--lx-accent': accent } as CSSProperties}>
      <canvas ref={canvasRef} className="lx-canvas" aria-hidden="true" />
      <div className="lx-loader" role="status" aria-live="polite" aria-hidden={ready}>
        <span className="lx-mono">
          {t('montando o tabuleiro')} <span className="lx-loader__step">/ {t(step)}</span>
        </span>
        <span className="lx-loader__bar">
          <span style={{ transform: `scaleX(${progress})` }} />
        </span>
        <span className="lx-mono lx-loader__pct">{String(pct).padStart(3, '0')}%</span>
      </div>
      <div className="lx-copy">{children}</div>
      <div className="lx-hud lx-mono" aria-hidden="true">
        <span>64 · 32</span>
        <span>{t('role para explorar')}</span>
      </div>
    </section>
  );
}

/**
 * Título dividido em letras para a entrada animada. Leitores de tela recebem a
 * frase inteira; as letras soltas ficam escondidas deles.
 */
export function SplitTitle({ id, parts }: { id: string; parts: [string, boolean][] }) {
  let n = 0;
  const full = parts.map(([text]) => text).join(' ');
  return (
    <h1 id={id} className="lx-title" aria-label={full}>
      {parts.map(([text, em], pi) => {
        const words = text.split(' ').map((w, wi) => (
          <span key={wi} className="lx-word" aria-hidden="true">
            {[...w].map((ch, ci) => (
              <span key={ci} className="lx-char" style={{ '--c': n++ } as CSSProperties}>
                {ch}
              </span>
            ))}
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
