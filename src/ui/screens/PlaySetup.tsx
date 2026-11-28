import { useState } from 'react';
import type { Color } from 'chess.js';
import { AI_LEVELS, type AiLevel } from '../../chess/ai';
import { TIME_CONTROLS, type GameConfig } from '../../game/useChessGame';
import { navigate } from '../router';
import { load, save } from '../../services/storage';
import { Avatar, Badge } from '../components/common';
import { trainerForLevel } from '../../shared/trainers';
import { Piece } from '../pieces/Piece';

type ColorChoice = Color | 'random';

export function PlaySetup({ onStart }: { onStart(c: GameConfig): void }) {
  const saved = load('lastSetup', { mode: 'ai' as 'ai' | 'local', aiLevel: 2 as AiLevel, color: 'w' as ColorChoice, timeControlId: '5+0' });
  const [mode, setMode] = useState(saved.mode);
  const [aiLevel, setAiLevel] = useState<AiLevel>(saved.aiLevel);
  const [color, setColor] = useState<ColorChoice>(saved.color);
  const [tc, setTc] = useState(saved.timeControlId);

  function start() {
    save('lastSetup', { mode, aiLevel, color, timeControlId: tc });
    const playerColor: Color = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    onStart({ mode, aiLevel, playerColor, timeControlId: tc });
  }

  return (
    <div className="setup">
      <h1>Nova partida</h1>

      <fieldset className="choice-group">
        <legend>Modo</legend>
        <div className="mode-cards">
          <button type="button" className={`mode-card ${mode === 'ai' ? 'on' : ''}`} aria-pressed={mode === 'ai'} onClick={() => setMode('ai')}>
            <span className="mode-icon"><Piece type="k" color="b" set="pieces.facetado" /></span>
            <strong>Contra a IA</strong>
            <span className="muted small">Quatro níveis, do aprendiz ao desafiador.</span>
          </button>
          <button type="button" className={`mode-card ${mode === 'local' ? 'on' : ''}`} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
            <span className="mode-icon"><Piece type="q" color="w" set="pieces.facetado" /></span>
            <strong>Local para dois</strong>
            <span className="muted small">Revezem no mesmo aparelho.</span>
          </button>
          <button type="button" className="mode-card" onClick={() => navigate('/online')}>
            <span className="mode-icon"><Piece type="n" color="w" set="pieces.traco" /></span>
            <strong>
              Online <Badge tone="demo">Novo</Badge>
            </strong>
            <span className="muted small">Jogue com um amigo por link ou com quem estiver procurando partida.</span>
          </button>
        </div>
      </fieldset>

      {mode === 'ai' && (
        <>
          <fieldset className="choice-group">
            <legend>Adversário</legend>
            <div className="trainer-cards">
              {AI_LEVELS.map((l) => {
                const t = trainerForLevel(l.level);
                return (
                  <button key={l.level} type="button" className={`trainer-card ${aiLevel === l.level ? 'on' : ''}`} aria-pressed={aiLevel === l.level} onClick={() => setAiLevel(l.level)}>
                    <Avatar avatarId={t.avatarItemId} frameId="frame.simples" size={56} />
                    <span className="tc-text">
                      <strong>{t.name}</strong>
                      <span className="tc-level">
                        Nível {l.level} · {l.name}
                      </span>
                      <small className="muted">{t.bio}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="muted small">Os treinadores são personagens da IA simples do jogo: cada um joga na força do seu nível. Vença um treinador para desbloquear o avatar dele.</p>
          </fieldset>
          <fieldset className="choice-group">
            <legend>Suas peças</legend>
            <div className="chips">
              {(
                [
                  ['w', 'Brancas'],
                  ['b', 'Pretas'],
                  ['random', 'Sorteio'],
                ] as [ColorChoice, string][]
              ).map(([c, label]) => (
                <button key={c} type="button" className={`chip ${color === c ? 'on' : ''}`} aria-pressed={color === c} onClick={() => setColor(c)}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <fieldset className="choice-group">
        <legend>Controle de tempo</legend>
        <div className="chips">
          {TIME_CONTROLS.map((t) => (
            <button key={t.id} type="button" className={`chip ${tc === t.id ? 'on' : ''}`} aria-pressed={tc === t.id} onClick={() => setTc(t.id)}>
              <strong>{t.label}</strong>
              <small>{t.group}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="setup-actions">
        <button type="button" className="btn primary big" onClick={start}>
          Começar
        </button>
      </div>
    </div>
  );
}
