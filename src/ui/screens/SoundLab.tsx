/**
 * Aba "Sons das peças": ouvir e comparar os timbres de lance e escolher o
 * usado nas partidas (salvo nos Ajustes).
 */
import { MOVE_SOUNDS, PACK_MOVE_SOUNDS, type MoveSound } from '../../audio/moveSounds';
import { moveSoundUnlockItem, moveSoundUnlocked } from '../../audio/packUnlock';
import { PACK_SOUNDS, type PackEvent } from '../../audio/packSounds';
import { BUNDLES } from '../../shared/catalog';
import { Piece } from '../pieces/Piece';
import { sound, type SoundName } from '../../audio/sound';
import { useStore } from '../../state/store';
import { Badge } from '../components/common';
import { hrefFor, navigate } from '../router';

import { t } from '../../i18n';
export function GalleryTabs({ active }: { active: 'animacoes' | 'sons' }) {
  return (
    <nav className="tabs gallery-tabs" aria-label={t('Galeria')}>
      <a href={hrefFor('/animacoes')} className={`tab ${active === 'animacoes' ? 'on' : ''}`} aria-current={active === 'animacoes' ? 'page' : undefined}>
        {t('Animações')}
      </a>
      <a href={hrefFor('/animacoes/sons')} className={`tab ${active === 'sons' ? 'on' : ''}`} aria-current={active === 'sons' ? 'page' : undefined}>
        {t('Sons')}
      </a>
    </nav>
  );
}

const PACK_EVENTS: [PackEvent, string][] = [
  ['move', 'Lance'],
  ['capture', 'Captura'],
  ['fork', 'Garfo'],
  ['mate', 'Mate'],
];

/** Toca uma pequena sequência para comparar: lance, lance, captura. */
function playSequence(style: string) {
  const seq: [SoundName, number][] = [
    ['move', 0],
    ['move', 450],
    ['capture', 900],
  ];
  for (const [name, at] of seq) setTimeout(() => sound.play(name, style), at);
}

function SoundCard({ m, num }: { m: MoveSound; num?: string }) {
  const { settings, updateSettings, wallet } = useStore();
  const inUse = settings.moveSound === m.id;
  const unlock = moveSoundUnlockItem(m);
  const unlocked = moveSoundUnlocked(m, wallet?.owned ?? []);
  return (
    <article className={`sound-card ${inUse && unlocked ? 'in-use' : ''} ${m.bundle ? `pack-sound bundle-${m.bundle.replace('bundle.', '')}` : ''}`}>
      <div className="sound-head">
        {unlock ? (
          <span className="pack-sound-icon" aria-hidden="true">
            <Piece type="n" color="w" set={unlock.id} />
          </span>
        ) : (
          <span className="sound-num">{num}</span>
        )}
        <div>
          <strong>{m.name}</strong>
          <p className="muted small">{m.description}</p>
        </div>
      </div>
      <div className="sound-actions">
        <button type="button" className="btn small primary" onClick={() => playSequence(m.id)} disabled={!settings.sound}>
          {t('▶ Ouvir')}
        </button>
        <button type="button" className="btn small" onClick={() => sound.play('move', m.id)} disabled={!settings.sound}>
          {t('Lance')}
        </button>
        <button type="button" className="btn small" onClick={() => sound.play('capture', m.id)} disabled={!settings.sound}>
          {t('Captura')}
        </button>
        <button type="button" className="btn small" onClick={() => sound.play('castle', m.id)} disabled={!settings.sound}>
          {t('Roque')}
        </button>
      </div>
      <div className="sound-foot">
        {!unlocked ? (
          <button type="button" className="btn small" onClick={() => navigate('/loja')}>
            🔒 {t('Vem com as peças {name}', { name: t(unlock!.name) })}
          </button>
        ) : inUse ? (
          <Badge tone="ok">{t('Em uso')}</Badge>
        ) : (
          <button type="button" className="btn small" onClick={() => updateSettings({ moveSound: m.id })}>
            {t('Usar este')}
          </button>
        )}
      </div>
    </article>
  );
}

export function SoundLab() {
  const { settings, updateSettings } = useStore();

  return (
    <div className="showcase">
      <GalleryTabs active="sons" />
      <div className="page-head">
        <div>
          <h1>{t('Sons das peças')}</h1>
          <p className="muted">
            {t('Ouça os timbres de lance e escolha o que mais combina. Todos são sintetizados pelo próprio jogo. A escolha vale nas partidas, no treino e na galeria.')}
          </p>
        </div>
      </div>

      {!settings.sound && (
        <div className="notice warn">
          {t('Os efeitos sonoros estão desligados.')}
          <button type="button" className="btn small" onClick={() => updateSettings({ sound: true })}>
            {t('Ligar sons')}
          </button>
        </div>
      )}

      <div className="sound-grid">
        {MOVE_SOUNDS.map((m, i) => (
          <SoundCard key={m.id} m={m} num={String(i + 1)} />
        ))}
      </div>

      <h2 className="section-title">{t('Timbres dos pacotes')}</h2>
      <p className="muted">{t('Cada pacote tem o "toc" do material das suas peças. Dá para ouvir todos; para usar, é preciso ter as peças do pacote.')}</p>
      <div className="sound-grid">
        {PACK_MOVE_SOUNDS.map((m) => (
          <SoundCard key={m.id} m={m} />
        ))}
      </div>

      <h2 className="section-title">{t('Sons dos pacotes')}</h2>
      <p className="muted">
        {t('Quando o efeito equipado é de um pacote temático, ele ganha um som próprio por cima do lance.')}
        {settings.packSounds === false ? t('Eles estão desligados nos Ajustes, mas dá para ouvir aqui.') : t('Dá para desligar nos Ajustes.')}
      </p>
      <div className="sound-grid">
        {BUNDLES.filter((b) => PACK_SOUNDS[b.id]).map((b) => {
          const piecesId = b.items.find((id) => id.startsWith('pieces.'))!;
          return (
            <article key={b.id} className={`sound-card pack-sound bundle-${b.id.replace('bundle.', '')}`}>
              <div className="sound-head">
                <span className="pack-sound-icon" aria-hidden="true">
                  <Piece type="k" color="w" set={piecesId} />
                </span>
                <strong>{b.name}</strong>
              </div>
              <div className="sound-actions">
                {PACK_EVENTS.map(([ev, label]) => (
                  <button key={ev} type="button" className="btn small" onClick={() => sound.playPack(b.id, ev, 0.01, true)} disabled={!settings.sound}>
                    {label}
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <p className="muted small">
        {t('"Ouvir" toca dois lances e uma captura. Xeque, promoção e mate somam um sinal musical a qualquer um desses timbres.')}
        <button type="button" className="link" onClick={() => navigate('/ajustes')}>
          {t('Volume e outros ajustes')}
        </button>
      </p>
    </div>
  );
}
