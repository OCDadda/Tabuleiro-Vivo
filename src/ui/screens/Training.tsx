/**
 * Aprender: problemas táticos por tema. Sem assinatura, FREE_DAILY_PUZZLES problemas novos
 * por dia (ver ../puzzleQuota.ts). Cada tema tem uma explicação curta do conceito, o progresso
 * e o próximo problema; o treinador escolhido comenta as tentativas.
 */
import { useState } from 'react';
import { LESSON_TRACKS, PUZZLES, TRACKS, getTrack, puzzlesOf, type Puzzle, type Track } from '../../shared/puzzles';
import { FREE_DAILY_PUZZLES, puzzleReward } from '../../shared/rewards';
import { useStore } from '../../state/store';
import { Amount, Avatar, Badge, EmptyState } from '../components/common';
import { Board } from '../components/Board';
import { Piece } from '../pieces/Piece';
import { getTrainer, TRAINERS, type Trainer } from '../../shared/trainers';
import { load, save } from '../../services/storage';
import { navigate } from '../router';
import { untilMidnightBR, usePuzzleQuota, type PuzzleQuota } from '../puzzleQuota';
import { Chess } from 'chess.js';
import { DailyCard } from './Daily';

import { t } from '../../i18n';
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
        <h2>{t('Seu treinador')}</h2>
        <span className="muted small">{t('Comenta suas tentativas. As explicações continuam as mesmas.')}</span>
      </div>
      <div className="coach-picker" role="radiogroup" aria-label={t('Treinador')}>
        {TRAINERS.map((tt) => (
          <button
            key={tt.id}
            type="button"
            role="radio"
            aria-checked={id === tt.id}
            className={`coach-option ${id === tt.id ? 'on' : ''}`}
            onClick={() => {
              setId(tt.id);
              save(COACH_KEY, { id: tt.id });
            }}
          >
            <Avatar avatarId={tt.avatarItemId} frameId="frame.simples" size={52} />
            <strong>{tt.name}</strong>
            <small className="muted">{tt.title}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function useSolved() {
  const { profile, wallet } = useStore();
  return new Set([...profile.puzzles.solved, ...(wallet?.solvedPuzzles ?? [])]);
}

/** Bolinhas do limite do dia (ou "ilimitado" para assinante). */
function QuotaCard({ quota }: { quota: PuzzleQuota }) {
  if (quota.limit === null) {
    return (
      <div className="quota-card is-sub">
        <span className="quota-card__label">{t('Assinante')}</span>
        <strong>{t('Problemas sem limite')}</strong>
        <span className="muted small">{quota.used}{' '}{t('abertos hoje')}</span>
      </div>
    );
  }
  return (
    <div className="quota-card">
      <span className="quota-card__label">{t('Problemas de hoje')}</span>
      <div className="quota-dots" aria-hidden="true">
        {Array.from({ length: quota.limit }, (_, i) => (
          <span key={i} className={i < quota.used ? 'on' : ''} />
        ))}
      </div>
      <strong>
        {quota.left > 0 ? t('{left} de {limit} livres', { left: quota.left, limit: quota.limit }) : t('Volte amanhã')}
      </strong>
      <span className="muted small">{quota.left > 0 ? t('Renova à meia-noite de Brasília.') : t('Novos problemas em {untilMidnightBR}.', { untilMidnightBR: untilMidnightBR() })}</span>
    </div>
  );
}

/** Tabuleiro pequeno, só para mostrar a posição de um problema. */
export function MiniBoard({ fen }: { fen: string }) {
  const { equipped } = useStore();
  const turn = new Chess(fen).turn();
  return (
    <div className="mini-board" aria-hidden="true">
      <Board
        fen={fen}
        orientation={turn}
        movable={null}
        legalMoves={[]}
        onMove={() => {}}
        pieceSet={equipped.pieces}
        boardTheme={equipped.board}
        showLegal={false}
        showCoords={false}
        label={t('Posição do problema')}
      />
    </div>
  );
}

function progressOf(track: Track, solved: Set<string>) {
  const list = puzzlesOf(track.id);
  const done = list.filter((p) => solved.has(p.id)).length;
  return { list, done, next: list.find((p) => !solved.has(p.id)) };
}

export function Training() {
  const { profile } = useStore();
  const solved = useSolved();
  const { quota } = usePuzzleQuota();
  // Continuar: o primeiro tema com problemas por fazer, na ordem do mais fácil.
  const nextTrack = TRACKS.map((tt) => ({ t: tt, ...progressOf(tt, solved) })).find((x) => x.next);
  const continueP = nextTrack?.next;
  const blocked = quota.left <= 0 && quota.limit !== null;

  return (
    <div className="learn">
      <header className="learn-head">
        <div>
          <h1>{t('Aprender')}</h1>
          <p className="muted">
            {t('{length} problemas de tática em {length2} temas, com explicação de cada conceito. Cada acerto inédito rende Quartzo.', { length: PUZZLES.length, length2: TRACKS.length })}
          </p>
          <div className="learn-stats">
            <span>
              <strong>{solved.size}</strong>{' '}{t('resolvidos')}
            </span>
            <span>
              <strong>{profile.puzzles.streak}</strong>{' '}{t('em sequência')}
            </span>
            <span>
              <strong>{profile.puzzles.bestStreak}</strong>{' '}{t('melhor sequência')}
            </span>
          </div>
        </div>
        <QuotaCard quota={quota} />
      </header>

      <div className="learn-daily">
        <DailyCard />
      </div>

      {continueP && nextTrack && (
        <section className="learn-continue">
          <MiniBoard fen={continueP.fen} />
          <div className="learn-continue__text">
            <span className="pc-theme">{nextTrack.t.title}</span>
            <h2>{continueP.title}</h2>
            <p className="muted">{continueP.goal}</p>
            {blocked && !quota.ids.includes(continueP.id) ? (
              <p className="learn-blocked">{t('Você já fez os {v} problemas de hoje. Volte em {untilMidnightBR}.', { v: FREE_DAILY_PUZZLES, untilMidnightBR: untilMidnightBR() })}</p>
            ) : (
              <button type="button" className="btn primary big" onClick={() => navigate(`/treino/${continueP.id}`)}>
                {t('Resolver agora')}
              </button>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="learn-tracks-h">
        <div className="hm-head">
          <h2 id="learn-tracks-h">{t('Temas')}</h2>
          <span className="muted small">{t('Do mais simples ao mais avançado')}</span>
        </div>
        <div className="track-grid">
          {TRACKS.map((tt) => {
            const { list, done } = progressOf(tt, solved);
            if (!list.length) return null;
            return (
              <button key={tt.id} type="button" className="track-card" onClick={() => navigate(`/treino/tema/${tt.id}`)}>
                <span className="track-card__icon" aria-hidden="true">
                  <Piece type={tt.icon} color="w" set="pieces.facetado" />
                </span>
                <span className="track-card__title">{tt.title}</span>
                <span className="track-card__lesson">{tt.lesson}</span>
                <span className="track-card__foot">
                  <span className="track-bar" aria-hidden="true">
                    <span style={{ width: `${(done / list.length) * 100}%` }} />
                  </span>
                  <span className="muted small">
                    {done}/{list.length}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {quota.limit !== null && (
        <section className="sub-teaser">
          <div>
            <h2>{t('Quer treinar sem limite?')}</h2>
            <p className="muted">{t('Com a assinatura, você abre quantos problemas quiser por dia. Sem ela, são {v} problemas novos por dia, de graça.', { v: FREE_DAILY_PUZZLES })}</p>
          </div>
          <button type="button" className="btn" onClick={() => navigate('/treino/assinatura')}>
            {t('Conhecer a assinatura')}
          </button>
        </section>
      )}

      <CoachPicker />

      <section className="tracks">
        {LESSON_TRACKS.filter((tt) => tt.status === 'coming-soon').map((tt) => (
          <div key={tt.id} className="track coming-soon">
            <strong>{tt.title}</strong>
            <span className="muted small">{tt.description}</span>
            <Badge tone="soon">{t('Em breve')}</Badge>
          </div>
        ))}
      </section>
    </div>
  );
}

function PuzzleCard({ p, index, solved, attempted, locked }: { p: Puzzle; index: number; solved: boolean; attempted: boolean; locked: boolean }) {
  const { wallet } = useStore();
  const rewarded = wallet?.solvedPuzzles.includes(p.id);
  return (
    <button
      type="button"
      className={`puzzle-card ${solved ? 'solved' : ''} ${locked ? 'locked' : ''}`}
      onClick={() => navigate(`/treino/${p.id}`)}
      aria-label={`${index}. ${p.title}${locked ? t(', liberado amanhã') : ''}`}
    >
      <span className="pc-num">{index}</span>
      <strong>{p.title}</strong>
      <span className="muted small">{p.goal}</span>
      <span className="pc-foot">
        <span className="pc-diff">{t(DIFF_LABEL[p.difficulty])}</span>
        {solved ? <Badge tone="ok">{t('Resolvido')}</Badge> : locked ? <Badge tone="soon">{t('Amanhã')}</Badge> : attempted ? <Badge>{t('Tentado')}</Badge> : null}
        {!rewarded && !solved && <Amount n={puzzleReward(p.difficulty)} />}
      </span>
    </button>
  );
}

export function TrackView({ id }: { id: string }) {
  const track = getTrack(id);
  const solved = useSolved();
  const { profile } = useStore();
  const { quota } = usePuzzleQuota();
  if (!track) {
    return (
      <EmptyState title={t('Tema não encontrado')} action={<button className="btn" onClick={() => navigate('/treino')}>{t('Voltar ao treino')}</button>}>
        {t('Ele pode ter mudado de nome.')}
      </EmptyState>
    );
  }
  const { list, done, next } = progressOf(track, solved);
  const attempted = new Set(profile.puzzles.history.map((h) => h.puzzleId));
  const blocked = quota.limit !== null && quota.left <= 0;
  const example = list[0];

  return (
    <div className="learn">
      <button type="button" className="link back-link" onClick={() => navigate('/treino')}>
        {t('← Todos os temas')}
      </button>
      <header className="track-hero">
        <div className="track-hero__text">
          <span className="pc-theme">
            {t('{done}/{length} resolvidos', { done: done, length: list.length })}
          </span>
          <h1>{track.title}</h1>
          <p className="track-hero__lesson">{track.lesson}</p>
          <div className="row wrap">
            {next && !(blocked && !quota.ids.includes(next.id)) ? (
              <button type="button" className="btn primary big" onClick={() => navigate(`/treino/${next.id}`)}>
                {done ? t('Continuar o tema') : t('Começar o tema')}
              </button>
            ) : next ? (
              <p className="learn-blocked">{t('Os {v} problemas de hoje já foram. Volte em {untilMidnightBR}.', { v: FREE_DAILY_PUZZLES, untilMidnightBR: untilMidnightBR() })}</p>
            ) : (
              <Badge tone="ok">{t('Tema completo')}</Badge>
            )}
          </div>
        </div>
        {example && <MiniBoard fen={(next ?? example).fen} />}
      </header>

      <QuotaCard quota={quota} />

      <div className="puzzle-grid">
        {list.map((p, i) => (
          <PuzzleCard key={p.id} p={p} index={i + 1} solved={solved.has(p.id)} attempted={attempted.has(p.id)} locked={blocked && !quota.ids.includes(p.id) && !solved.has(p.id)} />
        ))}
      </div>
    </div>
  );
}

export function Subscription() {
  const { quota } = usePuzzleQuota();
  return (
    <div className="learn sub-page">
      <button type="button" className="link back-link" onClick={() => navigate('/treino')}>
        {t('← Voltar ao treino')}
      </button>
      <h1>{t('Assinatura')}</h1>
      {quota.limit === null ? (
        <p className="lead">{t('Sua assinatura está ativa: problemas sem limite todos os dias.')}</p>
      ) : (
        <p className="lead">{t('Hoje todo mundo tem {v} problemas novos por dia, de graça. A assinatura libera o treino sem limite.', { v: FREE_DAILY_PUZZLES })}</p>
      )}
      <div className="plans">
        <div className="plan">
          <h2>{t('Grátis')}</h2>
          <ul>
            <li>{FREE_DAILY_PUZZLES}{' '}{t('problemas novos por dia')}</li>
            <li>{t('Todos os temas e explicações')}</li>
            <li>{t('Partidas contra a IA e online')}</li>
          </ul>
        </div>
        <div className="plan plan--sub">
          <h2>{t('Assinante')}</h2>
          <ul>
            <li>{t('Problemas sem limite diário')}</li>
            <li>{t('Todos os temas e explicações')}</li>
            <li>{t('Partidas contra a IA e online')}</li>
          </ul>
          <button type="button" className="btn primary" disabled>
            {t('Em breve')}
          </button>
          <p className="muted small">{t('A assinatura ainda não está à venda. Quando estiver, aparece aqui.')}</p>
        </div>
      </div>
    </div>
  );
}
