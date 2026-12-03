import { useState } from 'react';
import type { Color } from 'chess.js';
import { AI_LEVELS, type AiLevel } from '../../chess/ai';
import { TIME_CONTROLS, type GameConfig } from '../../game/useChessGame';
import { navigate } from '../router';
import { load, save } from '../../services/storage';
import { RobotAvatar } from '../components/RobotAvatar';
import { botForLevel } from '../../shared/bots';
import { Piece } from '../pieces/Piece';

import { t } from '../../i18n';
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

  const colors: [ColorChoice, string][] = [
    ['w', t('Brancas')],
    ['random', t('Sorteio')],
    ['b', t('Pretas')],
  ];

  return (
    <div className="setup setup-clean">
      <h1>{t('Nova partida')}</h1>

      <div className="seg" role="group" aria-label={t('Modo')}>
        <button type="button" className={mode === 'ai' ? 'on' : ''} aria-pressed={mode === 'ai'} onClick={() => setMode('ai')}>
          <span className="seg-icon"><Piece type="k" color="b" set="pieces.facetado" /></span>
          {t('Contra a IA')}
        </button>
        <button type="button" className={mode === 'local' ? 'on' : ''} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
          <span className="seg-icon"><Piece type="q" color="w" set="pieces.facetado" /></span>
          {t('Dois jogadores')}
        </button>
        <button type="button" onClick={() => navigate('/online')}>
          <span className="seg-icon"><Piece type="n" color="w" set="pieces.facetado" /></span>
          {t('Online')}
        </button>
      </div>

      {mode === 'ai' && (
        <section className="setup-block" aria-label={t('Adversário')}>
          <div className="opponents">
            {AI_LEVELS.map((l) => {
              const tt = botForLevel(l.level);
              return (
                <button
                  key={l.level}
                  type="button"
                  className={`opponent ${aiLevel === l.level ? 'on' : ''}`}
                  aria-pressed={aiLevel === l.level}
                  aria-label={t('{name}, nível {level}, {name2}', { name: tt.name, level: l.level, name2: l.name })}
                  onClick={() => setAiLevel(l.level)}
                >
                  <RobotAvatar level={l.level} size={52} />
                  <strong>{tt.name}</strong>
                  <span className="opp-level">{l.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="setup-row">
        {mode === 'ai' && (
          <div className="seg seg-colors" role="group" aria-label={t('Suas peças')}>
            {colors.map(([c, label]) => (
              <button key={c} type="button" className={color === c ? 'on' : ''} aria-pressed={color === c} aria-label={label} title={label} onClick={() => setColor(c)}>
                <span className="seg-icon big">
                  {c === 'random' ? (
                    <span className="half-king">
                      <Piece type="k" color="w" set="pieces.facetado" />
                      <Piece type="k" color="b" set="pieces.facetado" />
                    </span>
                  ) : (
                    <Piece type="k" color={c} set="pieces.facetado" />
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="seg seg-time" role="group" aria-label={t('Tempo')}>
          {TIME_CONTROLS.map((tt) => (
            <button key={tt.id} type="button" className={tc === tt.id ? 'on' : ''} aria-pressed={tc === tt.id} title={tt.group} onClick={() => setTc(tt.id)}>
              {tt.id === 'none' ? t('Livre') : tt.label}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="btn primary big setup-go" onClick={start}>
        {t('Jogar')}
      </button>
    </div>
  );
}
