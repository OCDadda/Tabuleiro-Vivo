import { useState } from 'react';
import { useStore } from '../../state/store';
import { Modal, Toggle } from '../components/common';
import { sound } from '../../audio/sound';
import { navigate } from '../router';
import { getMoveSound } from '../../audio/moveSounds';
import type { Settings as S } from '../../state/types';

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
      <h1>Ajustes</h1>

      <section className="panel-block">
        <h2>Animações</h2>
        <Toggle label="Animações" hint="Movimento das peças e efeitos visuais." checked={s.animations} onChange={u('animations')} />
        <Toggle label="Destaques táticos" hint="Mostra garfos e outras ameaças reais quando acontecem." checked={s.tacticalFx} onChange={u('tacticalFx')} disabled={!s.animations} />
        <Toggle
          label="Poses de ameaça no xeque"
          hint="A peça que dá xeque saca uma arma estilizada (sniper, lança, espada…) e mira no rei."
          checked={s.threatFx}
          onChange={u('threatFx')}
          disabled={!s.animations}
        />
        <Toggle label="Cenas especiais" hint="Ex.: a cena do mate da dama. Sempre podem ser puladas." checked={s.specialScenes} onChange={u('specialScenes')} disabled={!s.animations} />
        <Segmented
          label="Movimento reduzido"
          value={s.reducedMotion}
          options={[
            ['system', 'Seguir sistema'],
            ['always', 'Sempre'],
            ['never', 'Nunca'],
          ]}
          onChange={u('reducedMotion')}
        />
        <Segmented
          label="Velocidade"
          value={s.animSpeed}
          options={[
            ['normal', 'Normal'],
            ['fast', 'Rápida'],
          ]}
          onChange={u('animSpeed')}
        />
        <p className="muted small">{reducedMotion ? 'Movimento reduzido ativo: efeitos aparecem sem deslocamento.' : 'Animações completas ativas.'}</p>
        <button type="button" className="btn" onClick={() => navigate('/animacoes')}>
          ▶ Ver galeria de animações
        </button>
      </section>

      <section className="panel-block">
        <h2>Som</h2>
        <Toggle label="Efeitos sonoros" checked={s.sound} onChange={u('sound')} />
        <Toggle
          label="Sons dos pacotes"
          hint="Efeitos de pacote ganham som próprio: lava, fanfarra, gelo, bolhas, pássaros, sinos…"
          checked={s.packSounds ?? true}
          onChange={u('packSounds')}
          disabled={!s.sound}
        />
        <div className="segmented-row">
          <span>
            Som das peças: <strong>{getMoveSound(s.moveSound).name}</strong>
          </span>
          <button type="button" className="btn small" onClick={() => navigate('/animacoes/sons')}>
            Ouvir e trocar
          </button>
        </div>
        <label className="range-row">
          <span>Volume</span>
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
        <h2>Tabuleiro</h2>
        <Toggle
          label="Skins dos dois jogadores no online"
          hint="Cada metade do tabuleiro, as peças e os efeitos dos lances aparecem com as skins do seu dono. Desligado, você vê tudo com as suas."
          checked={s.onlineSkins ?? true}
          onChange={u('onlineSkins')}
        />
        <Toggle
          label="Classificar lances (Stockfish)"
          hint="Nas partidas solo: brilhante, ótimo, imprecisão, capivarada… Analisa só depois do lance — nunca sugere o próximo."
          checked={s.moveAnalysis}
          onChange={u('moveAnalysis')}
        />
        <Segmented
          label="Velocidade da IA"
          value={s.aiSpeed}
          options={[
            ['rapida', 'Rápida'],
            ['natural', 'Natural'],
            ['pensativa', 'Pensativa'],
          ]}
          onChange={u('aiSpeed')}
        />
        <Toggle
          label="Pré-lances"
          hint="Contra a IA e no online: escolha seu próximo lance enquanto o adversário pensa. Ele é feito na hora, se ainda for legal."
          checked={s.premoves}
          onChange={u('premoves')}
        />
        <Toggle label="Mostrar lances possíveis" checked={s.showLegalMoves} onChange={u('showLegalMoves')} />
        <Toggle label="Coordenadas" checked={s.showCoordinates} onChange={u('showCoordinates')} />
        <Toggle label="Promover para dama automaticamente" checked={s.autoQueen} onChange={u('autoQueen')} />
        <Segmented
          label="Notação"
          value={s.notation}
          options={[
            ['pt', 'Português (C, B, T, D, R)'],
            ['intl', 'Internacional (N, B, R, Q, K)'],
          ]}
          onChange={u('notation')}
        />
      </section>

      <section className="panel-block">
        <h2>Aparência e acessibilidade</h2>
        <Segmented
          label="Tema da interface"
          value={s.uiTheme}
          options={[
            ['dark', 'Escuro'],
            ['light', 'Claro'],
            ['system', 'Sistema'],
          ]}
          onChange={u('uiTheme')}
        />
        <p className="muted small">Para máxima legibilidade, o tabuleiro “Alto contraste” é gratuito na seção Personalizar. O tabuleiro aceita navegação por setas e Enter.</p>
      </section>

      <section className="panel-block">
        <h2>Créditos</h2>
        <p className="small">
          A classificação dos lances usa o <strong>Stockfish 17.1</strong>, motor de xadrez livre, na versão para navegador <strong>stockfish.js</strong>.
          Ambos são distribuídos sob a licença GPLv3.
        </p>
        <ul className="small credits-list">
          <li>
            Código-fonte do Stockfish: <a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noreferrer">github.com/official-stockfish/Stockfish</a>
          </li>
          <li>
            Código-fonte do stockfish.js: <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">github.com/nmrugg/stockfish.js</a>
          </li>
          <li>
            Licença: <a href="engine/COPYING-stockfish.txt" target="_blank" rel="noreferrer">GPLv3</a> · Autores: <a href="engine/AUTHORS-stockfish.txt" target="_blank" rel="noreferrer">lista</a>
          </li>
        </ul>
        <p className="muted small">Regras validadas pela biblioteca chess.js (BSD-2). Peças, tabuleiros, sons e animações são originais deste projeto.</p>
      </section>

      <section className="panel-block">
        <h2>Privacidade</h2>
        <Toggle label="Perfil público" hint="Só terá efeito quando o modo online existir." checked={s.publicProfile} onChange={u('publicProfile')} />
        <Toggle label="Compartilhar estatísticas" hint="Só terá efeito quando o modo online existir." checked={s.shareStats} onChange={u('shareStats')} />
        <p className="muted small">Não coletamos e-mail, senha ou dados pessoais. O servidor de demonstração guarda apenas um identificador anônimo, saldo e itens.</p>
        <button type="button" className="btn danger" onClick={() => setConfirmReset(true)}>
          Apagar dados locais
        </button>
      </section>

      {confirmReset && (
        <Modal
          title="Apagar dados locais?"
          onClose={() => setConfirmReset(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
              <button type="button" className="btn danger" onClick={resetLocalData}>
                Apagar
              </button>
            </>
          }
        >
          <p>Isso remove ajustes, histórico e progresso deste navegador e cria um novo perfil anônimo. O saldo do perfil atual ficará inacessível. Não dá para desfazer.</p>
        </Modal>
      )}
    </div>
  );
}
