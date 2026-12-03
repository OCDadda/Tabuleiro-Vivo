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

function useSolved() {
  const { profile, wallet } = useStore();
  return new Set([...profile.puzzles.solved, ...(wallet?.solvedPuzzles ?? [])]);
}

/** Bolinhas do limite do dia (ou "ilimitado" para assinante). */
function QuotaCard({ quota }: { quota: PuzzleQuota }) {
  if (quota.limit === null) {
    return (
      <div className="quota-card is-sub">
        <span className="quota-card__label">Assinante</span>
        <strong>Problemas sem limite</strong>
        <span className="muted small">{quota.used} abertos hoje</span>
      </div>
    );
  }
  return (
    <div className="quota-card">
      <span className="quota-card__label">Problemas de hoje</span>
      <div className="quota-dots" aria-hidden="true">
        {Array.from({ length: quota.limit }, (_, i) => (
          <span key={i} className={i < quota.used ? 'on' : ''} />
        ))}
      </div>
      <strong>
        {quota.left > 0 ? `${quota.left} de ${quota.limit} livres` : 'Volte amanhã'}
      </strong>
      <span className="muted small">{quota.left > 0 ? 'Renova à meia-noite de Brasília.' : `Novos problemas em ${untilMidnightBR()}.`}</span>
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
        label="Posição do problema"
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
  const nextTrack = TRACKS.map((t) => ({ t, ...progressOf(t, solved) })).find((x) => x.next);
  const continueP = nextTrack?.next;
  const blocked = quota.left <= 0 && quota.limit !== null;

  return (
    <div className="learn">
      <header className="learn-head">
        <div>
          <h1>Aprender</h1>
          <p className="muted">
            {PUZZLES.length} problemas de tática em {TRACKS.length} temas, com explicação de cada conceito. Cada acerto inédito rende Quartzo.
          </p>
          <div className="learn-stats">
            <span>
              <strong>{solved.size}</strong> resolvidos
            </span>
            <span>
              <strong>{profile.puzzles.streak}</strong> em sequência
            </span>
            <span>
              <strong>{profile.puzzles.bestStreak}</strong> melhor sequência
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
              <p className="learn-blocked">Você já fez os {FREE_DAILY_PUZZLES} problemas de hoje. Volte em {untilMidnightBR()}.</p>
            ) : (
              <button type="button" className="btn primary big" onClick={() => navigate(`/treino/${continueP.id}`)}>
                Resolver agora
              </button>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="learn-tracks-h">
        <div className="hm-head">
          <h2 id="learn-tracks-h">Temas</h2>
          <span className="muted small">Do mais simples ao mais avançado</span>
        </div>
        <div className="track-grid">
          {TRACKS.map((t) => {
            const { list, done } = progressOf(t, solved);
            if (!list.length) return null;
            return (
              <button key={t.id} type="button" className="track-card" onClick={() => navigate(`/treino/tema/${t.id}`)}>
                <span className="track-card__icon" aria-hidden="true">
                  <Piece type={t.icon} color="w" set="pieces.facetado" />
                </span>
                <span className="track-card__title">{t.title}</span>
                <span className="track-card__lesson">{t.lesson}</span>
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
            <h2>Quer treinar sem limite?</h2>
            <p className="muted">Com a assinatura, você abre quantos problemas quiser por dia. Sem ela, são {FREE_DAILY_PUZZLES} problemas novos por dia, de graça.</p>
          </div>
          <button type="button" className="btn" onClick={() => navigate('/treino/assinatura')}>
            Conhecer a assinatura
          </button>
        </section>
      )}

      <CoachPicker />

      <section className="tracks">
        {LESSON_TRACKS.filter((t) => t.status === 'coming-soon').map((t) => (
          <div key={t.id} className="track coming-soon">
            <strong>{t.title}</strong>
            <span className="muted small">{t.description}</span>
            <Badge tone="soon">Em breve</Badge>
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
      aria-label={`${index}. ${p.title}${locked ? ', liberado amanhã' : ''}`}
    >
      <span className="pc-num">{index}</span>
      <strong>{p.title}</strong>
      <span className="muted small">{p.goal}</span>
      <span className="pc-foot">
        <span className="pc-diff">{DIFF_LABEL[p.difficulty]}</span>
        {solved ? <Badge tone="ok">Resolvido</Badge> : locked ? <Badge tone="soon">Amanhã</Badge> : attempted ? <Badge>Tentado</Badge> : null}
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
      <EmptyState title="Tema não encontrado" action={<button className="btn" onClick={() => navigate('/treino')}>Voltar ao treino</button>}>
        Ele pode ter mudado de nome.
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
        ← Todos os temas
      </button>
      <header className="track-hero">
        <div className="track-hero__text">
          <span className="pc-theme">
            {done}/{list.length} resolvidos
          </span>
          <h1>{track.title}</h1>
          <p className="track-hero__lesson">{track.lesson}</p>
          <div className="row wrap">
            {next && !(blocked && !quota.ids.includes(next.id)) ? (
              <button type="button" className="btn primary big" onClick={() => navigate(`/treino/${next.id}`)}>
                {done ? 'Continuar o tema' : 'Começar o tema'}
              </button>
            ) : next ? (
              <p className="learn-blocked">Os {FREE_DAILY_PUZZLES} problemas de hoje já foram. Volte em {untilMidnightBR()}.</p>
            ) : (
              <Badge tone="ok">Tema completo</Badge>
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
        ← Voltar ao treino
      </button>
      <h1>Assinatura</h1>
      {quota.limit === null ? (
        <p className="lead">Sua assinatura está ativa: problemas sem limite todos os dias.</p>
      ) : (
        <p className="lead">Hoje todo mundo tem {FREE_DAILY_PUZZLES} problemas novos por dia, de graça. A assinatura libera o treino sem limite.</p>
      )}
      <div className="plans">
        <div className="plan">
          <h2>Grátis</h2>
          <ul>
            <li>{FREE_DAILY_PUZZLES} problemas novos por dia</li>
            <li>Todos os temas e explicações</li>
            <li>Partidas contra a IA e online</li>
          </ul>
        </div>
        <div className="plan plan--sub">
          <h2>Assinante</h2>
          <ul>
            <li>Problemas sem limite diário</li>
            <li>Todos os temas e explicações</li>
            <li>Partidas contra a IA e online</li>
          </ul>
          <button type="button" className="btn primary" disabled>
            Em breve
          </button>
          <p className="muted small">A assinatura ainda não está à venda. Quando estiver, aparece aqui.</p>
        </div>
      </div>
    </div>
  );
}
