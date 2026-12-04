/**
 * Botões magnéticos da tela inicial: com o mouse perto, o botão desliza um
 * pouco na direção dele e o texto vai um pouco mais (dá profundidade). Um
 * ouvinte só no documento; posição medida ao entrar; suavização por tempo do
 * quadro (igual em 60 e 120 Hz). Só `transform` muda. Sem toque e sem
 * movimento reduzido.
 */
const SELECTOR = '.home .btn.big, .hm-equipped';
const PULL = 0.28;
const MAX = 10;

interface Active {
  el: HTMLElement;
  rect: DOMRect;
  tx: number;
  ty: number;
  x: number;
  y: number;
  leaving: boolean;
}

const active = new Map<HTMLElement, Active>();
let raf = 0;
let last = 0;

function tick(now: number) {
  raf = 0;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  const k = 1 - Math.exp(-dt * 12);
  for (const a of active.values()) {
    const gx = a.leaving ? 0 : a.tx;
    const gy = a.leaving ? 0 : a.ty;
    a.x += (gx - a.x) * k;
    a.y += (gy - a.y) * k;
    if (a.leaving && Math.abs(a.x) + Math.abs(a.y) < 0.05) {
      a.el.style.removeProperty('translate');
      active.delete(a.el);
      continue;
    }
    a.el.style.translate = `${a.x.toFixed(2)}px ${a.y.toFixed(2)}px`;
  }
  if (active.size) raf = requestAnimationFrame(tick);
  else last = 0;
}

function onMove(e: PointerEvent) {
  if (e.pointerType === 'touch' || document.documentElement.dataset.motion === 'reduced') return;
  const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null;
  for (const a of active.values()) if (a.el !== el) a.leaving = true;
  if (el) {
    let a = active.get(el);
    if (!a) {
      a = { el, rect: el.getBoundingClientRect(), tx: 0, ty: 0, x: 0, y: 0, leaving: false };
      active.set(el, a);
    }
    a.leaving = false;
    const cx = a.rect.left + a.rect.width / 2;
    const cy = a.rect.top + a.rect.height / 2;
    a.tx = Math.max(-MAX, Math.min(MAX, (e.clientX - cx) * PULL));
    a.ty = Math.max(-MAX, Math.min(MAX, (e.clientY - cy) * PULL));
  }
  if (active.size && !raf) raf = requestAnimationFrame(tick);
}

export function initMagnet() {
  if (typeof document === 'undefined') return;
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('scroll', () => active.forEach((a) => (a.rect = a.el.getBoundingClientRect())), { passive: true, capture: true });
}
