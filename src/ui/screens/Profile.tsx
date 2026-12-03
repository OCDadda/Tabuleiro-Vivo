import { useState } from 'react';
import { useStore } from '../../state/store';
import { Amount, Avatar, Badge, EmptyState } from '../components/common';
import { END_REASON_PT } from '../../chess/core';
import { getItem, CATALOG, isFreeItem } from '../../shared/catalog';
import { PUZZLES, getPuzzle } from '../../shared/puzzles';
import { SEASON_POINTS } from '../../shared/currency';
import { ACCOUNTS_AVAILABLE } from '../../services/account';
import { hrefFor, navigate } from '../router';
import { AccountGames, RatingCards } from './Account';
import type { RecentGame } from '../../state/types';

import { t, tServer } from '../../i18n';
function outcomeFor(g: RecentGame): { label: string; tone: 'ok' | 'warn' | 'neutral' } {
  if (g.result === '1/2-1/2') return { label: t('Empate'), tone: 'neutral' };
  const winner = g.result === '1-0' ? 'w' : 'b';
  if (g.mode === 'local') return { label: winner === 'w' ? t('Brancas venceram') : t('Pretas venceram'), tone: 'neutral' };
  return winner === g.playerColor ? { label: t('Vitória'), tone: 'ok' } : { label: t('Derrota'), tone: 'warn' };
}

export function Profile() {
  const store = useStore();
  const { identity, profile, equipped, wallet, walletStatus, account } = store;
  const [name, setName] = useState(identity.displayName);
  const [copied, setCopied] = useState<string | null>(null);

  const ai = profile.recentGames.filter((g) => g.mode === 'ai');
  const wins = ai.filter((g) => outcomeFor(g).tone === 'ok').length;
  const losses = ai.filter((g) => outcomeFor(g).tone === 'warn').length;
  const draws = ai.filter((g) => g.result === '1/2-1/2').length;
  const ownedCount = wallet ? wallet.owned.length : CATALOG.filter(isFreeItem).length;

  async function copyPgn(g: RecentGame) {
    try {
      await navigator.clipboard.writeText(g.pgn);
      setCopied(g.id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied('erro');
    }
  }

  return (
    <div className="profile">
      <section className="profile-card">
        <Avatar avatarId={equipped.avatar} frameId={equipped.frame} size={84} pieceSet={equipped.pieces} />
        <div className="profile-main">
          {account ? (
            <div className="account-line">
              <strong className="profile-name">{account.username}</strong>
              <Badge tone="ok">{t('Conta')}</Badge>
              <a className="btn small" href={hrefFor('/conta')}>
                {t('Gerenciar conta')}
              </a>
              <a className="btn small" href={hrefFor('/ranking')}>
                {t('Ranking')}
              </a>
            </div>
          ) : (
            <>
              <form
                className="name-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  store.rename(name);
                }}
              >
                <label htmlFor="pname" className="muted small">
                  {t('Nome de visitante')}
                </label>
                <div className="row">
                  <input id="pname" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
                  <button type="submit" className="btn small" disabled={name.trim() === identity.displayName}>
                    {t('Salvar')}
                  </button>
                </div>
              </form>
              <div className="row wrap">
                <Badge tone="demo">{t('Visitante')}</Badge>
                {ACCOUNTS_AVAILABLE && (
                  <a className="btn small primary" href={hrefFor('/conta')}>
                    {t('Entrar ou criar conta')}
                  </a>
                )}
              </div>
              <p className="muted small">
                {ACCOUNTS_AVAILABLE
                  ? t('Sem conta, seu progresso fica neste navegador e o saldo fica no servidor ligado a um identificador anônimo. Criando uma conta, eles passam para ela.')
                  : t('Nesta versão de demonstração não há contas: o progresso fica só neste navegador.')}
              </p>
            </>
          )}
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat">
          <span className="stat-num">{walletStatus === 'ready' && wallet ? <Amount n={wallet.balance} /> : '—'}</span>
          <span className="stat-label">{t('Quartzo')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{wallet?.seasonPoints ?? 0}</span>
          <span className="stat-label">
            {SEASON_POINTS.plural} <Badge tone="soon">{t('torneios em breve')}</Badge>
          </span>
        </div>
        <div className="stat">
          <span className="stat-num">
            {wins}/{draws}/{losses}
          </span>
          <span className="stat-label">{t('V/E/D contra a IA')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">
            {profile.puzzles.solved.length}/{PUZZLES.length}
          </span>
          <span className="stat-label">{t('problemas')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">{profile.puzzles.bestStreak}</span>
          <span className="stat-label">{t('melhor sequência')}</span>
        </div>
        <div className="stat">
          <span className="stat-num">
            {ownedCount}/{CATALOG.length}
          </span>
          <span className="stat-label">{t('itens na coleção')}</span>
        </div>
      </section>

      {account && (
        <section className="panel-block">
          <div className="panel-head">
            <h2>{t('Rating e partidas online')}</h2>
            <a className="link" href={hrefFor('/ranking')}>
              {t('Ranking')}
            </a>
          </div>
          <RatingCards />
          <AccountGames />
        </section>
      )}

      <section className="panel-block">
        <div className="panel-head">
          <h2>{t('Equipado')}</h2>
          <button type="button" className="link" onClick={() => navigate('/loja')}>
            {t('Personalizar')}
          </button>
        </div>
        <ul className="equipped-list">
          {Object.entries(equipped).map(([kind, id]) => (
            <li key={kind}>
              <span className="muted small">{kindLabel(kind)}</span>
              <strong>{getItem(id)?.name}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel-block">
        <h2>{t('Partidas recentes')}</h2>
        {profile.recentGames.length === 0 ? (
          <EmptyState title={t('Nenhuma partida ainda')} action={<button className="btn primary" onClick={() => navigate('/jogar')}>{t('Jogar agora')}</button>}>
            {t('Suas partidas terminadas aparecem aqui.')}
          </EmptyState>
        ) : (
          <ul className="history">
            {profile.recentGames.map((g) => {
              const o = outcomeFor(g);
              return (
                <li key={g.id}>
                  <div>
                    <Badge tone={o.tone}>{o.label}</Badge>
                    <span>
                      {g.mode === 'ai' ? t('vs IA nível {aiLevel}', { aiLevel: g.aiLevel }) : g.mode === 'online' ? t('Online vs {v}', { v: g.opponent ?? 'adversário' }) : t('Local')} ·{' '}
                      {g.reason === 'abandon' ? t('Desconexão') : g.reason === 'aborted' ? t('Cancelada') : END_REASON_PT[g.reason]}{' '}{t('· {ceil} lances', { ceil: Math.ceil(g.moves.length / 2) })}
                    </span>
                  </div>
                  <div className="row">
                    <span className="muted small">{new Date(g.date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                    <button type="button" className="btn small" onClick={() => copyPgn(g)}>
                      {copied === g.id ? t('Copiado!') : t('Copiar PGN')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel-block">
        <h2>{t('Histórico de problemas')}</h2>
        {profile.puzzles.history.length === 0 ? (
          <p className="muted">{t('Nenhuma tentativa ainda.')}</p>
        ) : (
          <ul className="history">
            {profile.puzzles.history.slice(0, 15).map((h, i) => (
              <li key={i}>
                <div>
                  <Badge tone={h.solved ? 'ok' : 'neutral'}>{h.solved ? (h.firstTry ? t('De primeira') : t('Resolvido')) : t('Solução vista')}</Badge>
                  <span>{getPuzzle(h.puzzleId)?.title ?? h.puzzleId}</span>
                  {h.usedHint && <span className="muted small">{t('· com dica')}</span>}
                </div>
                <span className="muted small">{new Date(h.date).toLocaleDateString('pt-BR')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel-block">
        <h2>{t('Movimentações de Quartzo')}</h2>
        <p className="muted small">{t('Registro mantido pelo servidor.')}</p>
        {walletStatus !== 'ready' || !wallet ? (
          <p className="muted">{t('Servidor indisponível — não foi possível carregar o registro.')}</p>
        ) : wallet.ledger.length === 0 ? (
          <p className="muted">{t('Nada por aqui ainda.')}</p>
        ) : (
          <ul className="history">
            {wallet.ledger.map((l) => (
              <li key={l.id}>
                <span>{tServer(l.reason)}</span>
                <span className={l.amount < 0 ? 'neg' : 'pos'}>
                  <Amount n={l.amount} signed />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function kindLabel(kind: string) {
  return (
    {
      pieces: t('Peças'),
      board: t('Tabuleiro'),
      moveFx: t('Movimento'),
      captureFx: t('Captura'),
      forkFx: t('Garfo'),
      mateFx: t('Xeque-mate'),
      frame: t('Moldura'),
      avatar: t('Avatar'),
    } as Record<string, string>
  )[kind];
}
