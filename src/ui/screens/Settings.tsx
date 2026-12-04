import { useState } from 'react';
import { LegalLinks } from './Legal';
import { useStore } from '../../state/store';
import { Modal, Toggle } from '../components/common';
import { sound } from '../../audio/sound';
import { navigate } from '../router';
import { getMoveSound } from '../../audio/moveSounds';
import type { Settings as S } from '../../state/types';
import { LANGS, t } from '../../i18n';
function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange(v: T): void }) {
  return (
    <div className="segmented-row">
      <span>{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Settings() {
  const { settings: s, updateSettings: set, resetLocalData, reducedMotion } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const u = <K extends keyof S>(k: K) => (v: S[K]) => set({ [k]: v } as Partial<S>);

  return (
    <div className="settings">
      <h1>{t('Ajustes')}</h1>

      <section className="panel-block">
        <h2>{t('Idioma')}</h2>
        <div className="lang-picker" role="radiogroup" aria-label={t('Idioma')}>
          {LANGS.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={s.lang === l.id} className={`lang-option ${s.lang === l.id ? 'on' : ''}`} onClick={() => set({ lang: l.id })}>
              <span className="lang-option__flag" aria-hidden="true">{l.flag}</span>
              <span>{l.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel-block">
        <h2>{t('Animações')}</h2>
        <Toggle label={t('Animações')} hint={t('Movimento das peças e efeitos visuais.')} checked={s.animations} onChange={u('animations')} />
        <Toggle label={t('Destaques táticos')} hint={t('Mostra garfos e outras ameaças reais quando acontecem.')} checked={s.tacticalFx} onChange={u('tacticalFx')} disabled={!s.animations} />
        <Toggle
          label={t('Poses de ameaça no xeque')}
          hint={t('A peça que dá xeque saca uma arma estilizada (sniper, lança, espada…) e mira no rei.')}
          checked={s.threatFx}
          onChange={u('threatFx')}
          disabled={!s.animations}
        />
        <Toggle label={t('Cenas especiais')} hint={t('Ex.: a cena do mate da dama. Sempre podem ser puladas.')} checked={s.specialScenes} onChange={u('specialScenes')} disabled={!s.animations} />
        <Segmented
          label={t('Movimento reduzido')}
          value={s.reducedMotion}
          options={[
            ['system', t('Seguir sistema')],
            ['always', t('Sempre')],
            ['never', t('Nunca')],
          ]}
          onChange={u('reducedMotion')}
        />
        <Segmented
          label={t('Velocidade')}
          value={s.animSpeed}
          options={[
            ['normal', t('Normal')],
            ['fast', t('Rápida')],
          ]}
          onChange={u('animSpeed')}
        />
        <p className="muted small">{reducedMotion ? t('Movimento reduzido ativo: efeitos aparecem sem deslocamento.') : t('Animações completas ativas.')}</p>
        <button type="button" className="btn" onClick={() => navigate('/animacoes')}>
          {t('▶ Ver galeria de animações')}
        </button>
      </section>

      <section className="panel-block">
        <h2>{t('Som')}</h2>
        <Toggle label={t('Efeitos sonoros')} checked={s.sound} onChange={u('sound')} />
        <Toggle
          label={t('Sons dos pacotes')}
          hint={t('Efeitos de pacote ganham som próprio: lava, fanfarra, gelo, bolhas, pássaros, sinos…')}
          checked={s.packSounds ?? true}
          onChange={u('packSounds')}
          disabled={!s.sound}
        />
        <div className="segmented-row">
          <span>
            {t('Som das peças:')}{' '}<strong>{getMoveSound(s.moveSound).name}</strong>
          </span>
          <button type="button" className="btn small" onClick={() => navigate('/animacoes/sons')}>
            {t('Ouvir e trocar')}
          </button>
        </div>
        <label className="range-row">
          <span>{t('Volume')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={s.volume}
            disabled={!s.sound}
            onChange={(e) => set({ volume: Number(e.target.value) })}
            onPointerUp={() => sound.play('move')}
          />
        </label>
      </section>

      <section className="panel-block">
        <h2>{t('Tabuleiro')}</h2>
        <Toggle
          label={t('Skins dos dois jogadores no online')}
          hint={t('Cada metade do tabuleiro, as peças e os efeitos dos lances aparecem com as skins do seu dono. Desligado, você vê tudo com as suas.')}
          checked={s.onlineSkins ?? true}
          onChange={u('onlineSkins')}
        />
        <Toggle
          label={t('Classificar lances (Stockfish)')}
          hint={t('Nas partidas solo: brilhante, ótimo, imprecisão, capivarada… Analisa só depois do lance — nunca sugere o próximo.')}
          checked={s.moveAnalysis}
          onChange={u('moveAnalysis')}
        />
        <Segmented
          label={t('Velocidade da IA')}
          value={s.aiSpeed}
          options={[
            ['rapida', t('Rápida')],
            ['natural', t('Natural')],
            ['pensativa', t('Pensativa')],
          ]}
          onChange={u('aiSpeed')}
        />
        <Toggle
          label={t('Pré-lances')}
          hint={t('Contra a IA e no online: escolha seu próximo lance enquanto o adversário pensa. Ele é feito na hora, se ainda for legal.')}
          checked={s.premoves}
          onChange={u('premoves')}
        />
        <Toggle label={t('Mostrar lances possíveis')} checked={s.showLegalMoves} onChange={u('showLegalMoves')} />
        <Toggle label={t('Coordenadas')} checked={s.showCoordinates} onChange={u('showCoordinates')} />
        <Toggle label={t('Promover para dama automaticamente')} checked={s.autoQueen} onChange={u('autoQueen')} />
        <Segmented
          label={t('Notação')}
          value={s.notation}
          options={[
            ['pt', t('Português (C, B, T, D, R)')],
            ['intl', t('Internacional (N, B, R, Q, K)')],
          ]}
          onChange={u('notation')}
        />
      </section>

      <section className="panel-block">
        <h2>{t('Aparência e acessibilidade')}</h2>
        <Segmented
          label={t('Tema da interface')}
          value={s.uiTheme}
          options={[
            ['dark', t('Escuro')],
            ['light', t('Claro')],
            ['system', t('Sistema')],
          ]}
          onChange={u('uiTheme')}
        />
        <p className="muted small">{t('Para máxima legibilidade, o tabuleiro “Alto contraste” é gratuito na seção Personalizar. O tabuleiro aceita navegação por setas e Enter.')}</p>
      </section>

      <section className="panel-block">
        <h2>{t('Créditos')}</h2>
        <p className="small">
          {t('A classificação dos lances usa o')}{' '}<strong>Stockfish 17.1</strong>{t(', motor de xadrez livre, na versão para navegador')}{' '}<strong>stockfish.js</strong>{t('. Ambos são distribuídos sob a licença GPLv3.')}
        </p>
        <ul className="small credits-list">
          <li>
            {t('Código-fonte do Stockfish:')}{' '}<a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noreferrer">{t('github.com/official-stockfish/Stockfish')}</a>
          </li>
          <li>
            {t('Código-fonte do stockfish.js:')}{' '}<a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">{t('github.com/nmrugg/stockfish.js')}</a>
          </li>
          <li>
            {t('Licença:')}{' '}<a href="engine/COPYING-stockfish.txt" target="_blank" rel="noreferrer">GPLv3</a>{' '}{t('· Autores:')}{' '}<a href="engine/AUTHORS-stockfish.txt" target="_blank" rel="noreferrer">{t('lista')}</a>
          </li>
        </ul>
        <p className="muted small">{t('Regras validadas pela biblioteca chess.js (BSD-2). Peças, tabuleiros, sons e animações são originais deste projeto.')}</p>
      </section>

      <section className="panel-block">
        <h2>{t('Privacidade')}</h2>
        <Toggle label={t('Perfil público')} hint={t('Só terá efeito quando o modo online existir.')} checked={s.publicProfile} onChange={u('publicProfile')} />
        <Toggle label={t('Compartilhar estatísticas')} hint={t('Só terá efeito quando o modo online existir.')} checked={s.shareStats} onChange={u('shareStats')} />
        <p className="muted small">{t('Visitantes são identificados só por um código anônimo. Veja o que guardamos e por quê na política de privacidade.')}</p>
        <LegalLinks />
        <button type="button" className="btn danger" onClick={() => setConfirmReset(true)}>
          {t('Apagar dados locais')}
        </button>
      </section>

      {confirmReset && (
        <Modal
          title={t('Apagar dados locais?')}
          onClose={() => setConfirmReset(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                {t('Cancelar')}
              </button>
              <button type="button" className="btn danger" onClick={resetLocalData}>
                {t('Apagar')}
              </button>
            </>
          }
        >
          <p>{t('Isso remove ajustes, histórico e progresso deste navegador e cria um novo perfil anônimo. O saldo do perfil atual ficará inacessível. Não dá para desfazer.')}</p>
        </Modal>
      )}
    </div>
  );
}
