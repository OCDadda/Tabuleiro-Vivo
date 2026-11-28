/**
 * Aba "Sons das peças": ouvir e comparar os timbres de lance e escolher o
 * usado nas partidas (salvo nos Ajustes).
 */
import { MOVE_SOUNDS } from '../../audio/moveSounds';
import { sound, type SoundName } from '../../audio/sound';
import { useStore } from '../../state/store';
import { Badge } from '../components/common';
import { hrefFor, navigate } from '../router';

export function GalleryTabs({ active }: { active: 'animacoes' | 'sons' }) {
  return (
    <nav className="tabs gallery-tabs" aria-label="Galeria">
      <a href={hrefFor('/animacoes')} className={`tab ${active === 'animacoes' ? 'on' : ''}`} aria-current={active === 'animacoes' ? 'page' : undefined}>
        Animações
      </a>
      <a href={hrefFor('/animacoes/sons')} className={`tab ${active === 'sons' ? 'on' : ''}`} aria-current={active === 'sons' ? 'page' : undefined}>
        Sons das peças
      </a>
    </nav>
  );
}

/** Toca uma pequena sequência para comparar: lance, lance, captura. */
function playSequence(style: string) {
  const seq: [SoundName, number][] = [
    ['move', 0],
    ['move', 450],
    ['capture', 900],
  ];
  for (const [name, at] of seq) setTimeout(() => sound.play(name, style), at);
}

export function SoundLab() {
  const { settings, updateSettings } = useStore();

  return (
    <div className="showcase">
      <GalleryTabs active="sons" />
      <div className="page-head">
        <div>
          <h1>Sons das peças</h1>
          <p className="muted">
            Ouça os 10 timbres de lance e escolha o que mais combina. Todos são sintetizados pelo próprio jogo. A escolha vale nas partidas, no treino e na
            galeria.
          </p>
        </div>
      </div>

      {!settings.sound && (
        <div className="notice warn">
          Os efeitos sonoros estão desligados.
          <button type="button" className="btn small" onClick={() => updateSettings({ sound: true })}>
            Ligar sons
          </button>
        </div>
      )}

      <div className="sound-grid">
        {MOVE_SOUNDS.map((m, i) => {
          const inUse = settings.moveSound === m.id;
          return (
            <article key={m.id} className={`sound-card ${inUse ? 'in-use' : ''}`}>
              <div className="sound-head">
                <span className="sound-num">{i + 1}</span>
                <div>
                  <strong>{m.name}</strong>
                  <p className="muted small">{m.description}</p>
                </div>
              </div>
              <div className="sound-actions">
                <button type="button" className="btn small primary" onClick={() => playSequence(m.id)} disabled={!settings.sound}>
                  ▶ Ouvir
                </button>
                <button type="button" className="btn small" onClick={() => sound.play('move', m.id)} disabled={!settings.sound}>
                  Lance
                </button>
                <button type="button" className="btn small" onClick={() => sound.play('capture', m.id)} disabled={!settings.sound}>
                  Captura
                </button>
                <button type="button" className="btn small" onClick={() => sound.play('castle', m.id)} disabled={!settings.sound}>
                  Roque
                </button>
              </div>
              <div className="sound-foot">
                {inUse ? (
                  <Badge tone="ok">Em uso</Badge>
                ) : (
                  <button type="button" className="btn small" onClick={() => updateSettings({ moveSound: m.id })}>
                    Usar este
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <p className="muted small">
        "Ouvir" toca dois lances e uma captura. Xeque, promoção e mate somam um sinal musical a qualquer um desses timbres.{' '}
        <button type="button" className="link" onClick={() => navigate('/ajustes')}>
          Volume e outros ajustes
        </button>
      </p>
    </div>
  );
}
