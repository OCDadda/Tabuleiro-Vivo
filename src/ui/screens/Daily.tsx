import { useState } from 'react';
import { brDate, dailyNumber, dailyPuzzle, dailyStreak, resultGrid, resultLine, shareText, type DailyResult } from '../../shared/daily';
import { load, save } from '../../services/storage';
import { sound } from '../../audio/sound';
import { navigate } from '../router';
import { untilMidnightBR } from '../puzzleQuota';
import { PuzzleBoard } from './PuzzleView';
import { MiniBoard } from './Training';

const KEY = 'daily';

type Results = Record<string, DailyResult>;

function loadResults(): Results {
  return load<{ results: Results }>(KEY, { results: {} }).results;
}

export function useDaily() {
  const [date] = useState(() => brDate());
  const [results, setResults] = useState<Results>(loadResults);
  const result = results[date] ?? null;
  function finish(r: Omit<DailyResult, 'date'>) {
    const all = loadResults();
    if (all[date]) return; // vale só a primeira tentativa do dia
    const next = { ...all, [date]: { date, ...r } };
    save(KEY, { results: next });
    setResults(next);
  }
  return { date, number: dailyNumber(date), puzzle: dailyPuzzle(date), result, streak: dailyStreak(results, date), finish };
}

function shareUrl() {
  return `${location.origin}${location.pathname}#desafio`;
}

export function DailyChallenge() {
  const d = useDaily();
  return (
    <PuzzleBoard
      key={d.puzzle.id}
      puzzleId={d.puzzle.id}
      daily={{
        title: `Desafio #${d.number}`,
        onFinish: d.finish,
        panel: d.result ? <DailyResultCard result={d.result} streak={d.streak} /> : (
          <p className="daily-intro">
            O mesmo problema para todo mundo hoje. Vale a primeira tentativa: cada erro vira um 🟥 no seu resultado.
          </p>
        ),
      }}
    />
  );
}

function DailyResultCard({ result, streak }: { result: DailyResult; streak: number }) {
  const [copied, setCopied] = useState(false);
  const text = shareText(result, streak, shareUrl());

  async function share() {
    sound.play('tap');
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  }

  return (
    <div className={`daily-result ${result.solved ? 'is-solved' : 'is-failed'}`}>
      <span className="daily-result__label">Desafio #{dailyNumber(result.date)}</span>
      <strong className="daily-result__line">{resultLine(result)}</strong>
      <span className="daily-result__grid" aria-label={`${result.mistakes} erros, ${result.hints} dicas`}>
        {resultGrid(result)}
      </span>
      {streak > 0 && <span className="daily-result__streak">🔥 {streak} {streak === 1 ? 'dia' : 'dias seguidos'}</span>}
      <div className="row wrap">
        <button type="button" className="btn primary" onClick={share}>
          {copied ? 'Copiado!' : 'Compartilhar'}
        </button>
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
      </div>
      <span className="muted small">Próximo desafio em {untilMidnightBR()}.</span>
    </div>
  );
}

/** Cartão do desafio para o início e o treino. */
export function DailyCard() {
  const d = useDaily();
  return (
    <button type="button" className={`daily-card ${d.result ? 'is-done' : ''}`} onClick={() => navigate('/desafio')}>
      <MiniBoard fen={d.puzzle.fen} />
      <span className="daily-card__text">
        <span className="daily-card__tag">Desafio diário #{d.number}</span>
        <strong>{d.result ? resultLine(d.result) : 'O problema do dia está no ar'}</strong>
        <span className="muted">
          {d.result ? `${resultGrid(d.result)} · novo em ${untilMidnightBR()}` : 'O mesmo para todo mundo. Resolva e compare com os amigos.'}
        </span>
        {d.streak > 0 && <span className="daily-card__streak">🔥 {d.streak} {d.streak === 1 ? 'dia' : 'dias seguidos'}</span>}
      </span>
      <span className="daily-card__go" aria-hidden="true">{d.result ? 'Ver' : 'Jogar'}</span>
    </button>
  );
}
