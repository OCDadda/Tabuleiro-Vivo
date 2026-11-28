import { LESSON_TRACKS, PUZZLES, THEME_LABEL } from '../../shared/puzzles';
import { puzzleReward } from '../../shared/rewards';
import { useStore } from '../../state/store';
import { useState } from 'react';
import { Amount, Avatar, Badge } from '../components/common';
import { getTrainer, TRAINERS, type Trainer } from '../../shared/trainers';
import { load, save } from '../../services/storage';
import { navigate } from '../router';

const DIFF_LABEL = ['', 'Iniciante', 'Básico', 'Intermediário', 'Avançado'];

const COACH_KEY = 'coach';

/** Treinador escolhido para comentar o treino (salvo no navegador). */
export function useCoach(): Trainer {
  const [id] = useState(() => load(COACH_KEY, { id: 'odete' }).id);
  return getTrainer(id) ?? TRAINERS[2];
}

function CoachPicker() {
  const [id, setId] = useState(() => load(COACH_KEY, { id: 'odete' }).id);
  return (
    <section className="panel-block">
      <div className="panel-head">
        <h2>Seu treinador</h2>
        <span className="muted small">Comenta suas tentativas. As explicações continuam as mesmas.</span>
      </div>
      <div className="coach-picker" role="radiogroup" aria-label="Treinador">
        {TRAINERS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={id === t.id}
            className={`coach-option ${id === t.id ? 'on' : ''}`}
            onClick={() => {
              setId(t.id);
              save(COACH_KEY, { id: t.id });
            }}
          >
            <Avatar avatarId={t.avatarItemId} frameId="frame.simples" size={52} />
            <strong>{t.name}</strong>
            <small className="muted">{t.title}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Training() {
  const { profile, wallet } = useStore();
  const solvedServer = new Set(wallet?.solvedPuzzles ?? []);
  const solvedLocal = new Set(profile.puzzles.solved);
  const attempted = new Set(profile.puzzles.history.map((h) => h.puzzleId));
  const nextUnsolved = PUZZLES.find((p) => !solvedLocal.has(p.id));

  return (
    <div className="training">
      <div className="page-head">
        <div>
          <h1>Treino</h1>
          <p className="muted">Problemas em dificuldade crescente. Cada acerto inédito rende Quartzo.</p>
        </div>
        <div className="stats-row">
          <div className="stat">
            <span className="stat-num">
              {solvedLocal.size}/{PUZZLES.length}
            </span>
            <span className="stat-label">resolvidos</span>
          </div>
          <div className="stat">
            <span className="stat-num">{profile.puzzles.streak}</span>
            <span className="stat-label">sequência</span>
          </div>
          <div className="stat">
            <span className="stat-num">{profile.puzzles.bestStreak}</span>
            <span className="stat-label">melhor sequência</span>
          </div>
        </div>
      </div>

      {nextUnsolved && (
        <button type="button" className="btn primary big" onClick={() => navigate(`/treino/${nextUnsolved.id}`)}>
          Continuar: {nextUnsolved.title}
        </button>
      )}

      <CoachPicker />

      <section className="tracks">
        {LESSON_TRACKS.map((t) => (
          <div key={t.id} className={`track ${t.status}`}>
            <strong>{t.title}</strong>
            <span className="muted small">{t.description}</span>
            {t.status === 'coming-soon' ? <Badge tone="soon">Em breve</Badge> : <Badge tone="ok">Disponível</Badge>}
          </div>
        ))}
      </section>

      {[1, 2, 3, 4].map((d) => {
        const list = PUZZLES.filter((p) => p.difficulty === d);
        if (list.length === 0) return null;
        return (
          <section key={d} className="puzzle-group">
            <h2>{DIFF_LABEL[d]}</h2>
            <div className="puzzle-grid">
              {list.map((p) => {
                const solved = solvedLocal.has(p.id);
                return (
                  <button key={p.id} type="button" className={`puzzle-card ${solved ? 'solved' : ''}`} onClick={() => navigate(`/treino/${p.id}`)}>
                    <span className="pc-theme">{THEME_LABEL[p.theme]}</span>
                    <strong>{p.title}</strong>
                    <span className="muted small">{p.goal}</span>
                    <span className="pc-foot">
                      {solved ? <Badge tone="ok">Resolvido</Badge> : attempted.has(p.id) ? <Badge>Tentado</Badge> : <Badge>Novo</Badge>}
                      {!solvedServer.has(p.id) && <Amount n={puzzleReward(p.difficulty)} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
