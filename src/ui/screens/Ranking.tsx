import { useEffect, useState } from 'react';
import { useStore } from '../../state/store';
import { accountApi, AccountError, ACCOUNTS_AVAILABLE, type LeaderboardRow } from '../../services/account';
import { RATING_CATEGORIES, RATING_CATEGORY_LABEL, type RatingCategory } from '../../shared/rating';
import { Badge, EmptyState, Spinner } from '../components/common';
import { hrefFor, navigate } from '../router';

import { t, tServer } from '../../i18n';
export function Ranking() {
  const { account } = useStore();
  const [cat, setCat] = useState<RatingCategory>('rapida');
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ACCOUNTS_AVAILABLE) return;
    setRows(null);
    setError(null);
    accountApi.leaderboard(cat).then(setRows, (e) => setError(e instanceof AccountError ? tServer(e.message) : t('Não foi possível carregar o ranking.')));
  }, [cat]);

  if (!ACCOUNTS_AVAILABLE) {
    return (
      <EmptyState title={t('Ranking indisponível nesta versão')} action={<button className="btn" onClick={() => navigate('/')}>{t('Ir para o início')}</button>}>
        {t('Esta versão de demonstração não tem servidor, então não há contas nem ranking.')}
      </EmptyState>
    );
  }

  return (
    <div className="ranking">
      <div className="page-head">
        <div>
          <h1>{t('Ranking')}</h1>
          <p className="muted">{t('Só aparecem contas que escolheram ficar públicas e já jogaram partidas que valem rating.')}</p>
        </div>
        {!account && (
          <a className="btn primary" href={hrefFor('/conta')}>
            {t('Entrar para participar')}
          </a>
        )}
      </div>
      <div className="seg" role="tablist" aria-label={t('Categoria')}>
        {RATING_CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
            {RATING_CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <section className="panel-block">
        {error ? (
          <p className="muted">{error}</p>
        ) : !rows ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <p className="muted">{t('Ninguém no ranking desta categoria ainda.')}</p>
        ) : (
          <table className="leaderboard">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{t('Jogador')}</th>
                <th scope="col">{t('Rating')}</th>
                <th scope="col">{t('Partidas')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.username} className={account?.username === r.username ? 'me' : ''}>
                  <td>{i + 1}</td>
                  <td>
                    {r.username}
                    {account?.username === r.username && <span className="pb-tag">{t('você')}</span>}
                  </td>
                  <td>
                    {r.rating} {r.provisional && <Badge tone="soon">{t('provisório')}</Badge>}
                  </td>
                  <td>{r.games}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
