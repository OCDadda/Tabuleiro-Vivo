import { useEffect, useState, type FormEvent } from 'react';
import { useStore } from '../../state/store';
import { accountApi, AccountError, ACCOUNTS_AVAILABLE, type AccountGame } from '../../services/account';
import { RATING_CATEGORIES, RATING_CATEGORY_LABEL } from '../../shared/rating';
import { getTimeControl } from '../../shared/timeControls';
import { Badge, EmptyState, Spinner, Toggle } from '../components/common';
import { hrefFor, navigate } from '../router';
import { useSupaAuth } from '../../services/supabaseAuth';
import { ChooseUsername, EmailAuthForms, EmailPasswordForm, LinkEmailForm, SupaNotice } from './AccountEmail';

const REASON_PT: Record<string, string> = {
  checkmate: 'Xeque-mate',
  resign: 'Desistência',
  timeout: 'Tempo esgotado',
  abandon: 'Desconexão',
  agreement: 'Empate combinado',
  stalemate: 'Afogamento',
  threefold: 'Repetição',
  fifty: 'Regra dos 50 lances',
  insufficient: 'Material insuficiente',
  aborted: 'Cancelada',
};

function errMsg(e: unknown) {
  return e instanceof AccountError ? e.message : 'Algo deu errado. Tente de novo.';
}

function PersistenceWarning() {
  const { accountPersistent } = useStore();
  if (accountPersistent) return null;
  return (
    <div className="notice warn" role="status">
      Este servidor ainda não tem banco de dados: contas, ratings e Quartzo podem ser apagados quando o site é atualizado. Use só para testar por enquanto.
    </div>
  );
}

function AuthForms({ emailAvailable, onBack }: { emailAvailable: boolean; onBack?: () => void }) {
  const { applyMe, wallet } = useStore();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === 'signup' && password !== confirm) return setError('As senhas não são iguais.');
    setBusy(true);
    try {
      const me = mode === 'login' ? await accountApi.login(username.trim(), password) : await accountApi.signup(username.trim(), password, isPublic);
      applyMe(me);
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel-block account-forms">
      {emailAvailable && <h2>Entrar com nome de usuário</h2>}
      {!emailAvailable && <div className="seg" role="tablist" aria-label="Entrar ou criar conta">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => (setMode('login'), setError(null))}>
          Entrar
        </button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => (setMode('signup'), setError(null))}>
          Criar conta
        </button>
      </div>}
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Nome de usuário</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_.\-]{3,20}"
            required
            title="3 a 20 caracteres: letras, números, ponto, hífen ou sublinhado"
          />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'signup' ? 8 : 1}
            maxLength={128}
            required
          />
        </label>
        {mode === 'signup' && (
          <>
            <label className="field">
              <span>Repita a senha</span>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
            </label>
            <Toggle label="Aparecer no ranking público" checked={isPublic} onChange={setIsPublic} hint="Mostra só o nome de usuário e o rating. Dá para mudar depois." />
            <p className="muted small">
              Não pedimos e-mail. Guarde bem a senha: sem e-mail, não há como recuperá-la.
              {wallet && wallet.balance > 0 ? ' O Quartzo e os itens deste navegador passam para a conta nova.' : ''}
            </p>
          </>
        )}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>
      {onBack && (
        <button type="button" className="link" onClick={onBack}>
          Voltar para o login por e-mail
        </button>
      )}
    </section>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        try {
          await accountApi.changePassword(current, next);
          setCurrent('');
          setNext('');
          setMsg({ ok: true, text: 'Senha trocada. Outras sessões abertas foram encerradas.' });
        } catch (err) {
          setMsg({ ok: false, text: errMsg(err) });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="field">
        <span>Senha atual</span>
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </label>
      <label className="field">
        <span>Nova senha</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
      </label>
      {msg && <p className={msg.ok ? 'ok-text small' : 'error-text small'} role="status">{msg.text}</p>}
      <button type="submit" className="btn" disabled={busy}>
        Trocar senha
      </button>
    </form>
  );
}

export function AccountGames() {
  const [games, setGames] = useState<AccountGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    accountApi.games().then(setGames, (e) => setError(errMsg(e)));
  }, []);
  if (error) return <p className="muted">{error}</p>;
  if (!games) return <Spinner />;
  if (games.length === 0) return <p className="muted">Nenhuma partida online com esta conta ainda.</p>;
  return (
    <ul className="history">
      {games.map((g) => {
        const won = (g.result === '1-0' && g.color === 'w') || (g.result === '0-1' && g.color === 'b');
        const draw = g.result === '1/2-1/2';
        const delta = g.ratingBefore != null && g.ratingAfter != null ? g.ratingAfter - g.ratingBefore : null;
        return (
          <li key={g.id}>
            <div>
              <Badge tone={won ? 'ok' : draw ? 'neutral' : 'warn'}>{won ? 'Vitória' : draw ? 'Empate' : 'Derrota'}</Badge>
              <span>
                vs {g.opponent}
                {!g.opponentIsAccount && <span className="muted small"> (visitante)</span>} · {REASON_PT[g.reason] ?? g.reason} · {getTimeControl(g.timeControlId).label}
              </span>
            </div>
            <div className="row">
              {delta != null ? (
                <span className={delta >= 0 ? 'pos' : 'neg'}>
                  {g.ratingAfter} ({delta >= 0 ? '+' : ''}
                  {delta})
                </span>
              ) : (
                <span className="muted small">sem rating</span>
              )}
              <span className="muted small">{new Date(g.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function RatingCards() {
  const { account, refreshAccount } = useStore();
  // O rating muda nas partidas online: recarrega ao abrir a tela.
  useEffect(() => {
    refreshAccount();
  }, [refreshAccount]);
  if (!account) return null;
  return (
    <div className="stats-grid">
      {RATING_CATEGORIES.map((c) => {
        const r = account.ratings[c];
        return (
          <div className="stat" key={c}>
            <span className="stat-num">{r && r.games > 0 ? r.rating : '—'}</span>
            <span className="stat-label">
              {RATING_CATEGORY_LABEL[c]}
              {r && r.games > 0 ? ` · ${r.games} partida${r.games === 1 ? '' : 's'}` : ' · sem partidas'}
              {r?.provisional && r.games > 0 && <Badge tone="soon">provisório</Badge>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Account() {
  const { account, accountStatus, applyMe, logout } = useStore();
  const supa = useSupaAuth();
  const [legacy, setLegacy] = useState(false);
  const emailAvailable = supa.status === 'ready';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ACCOUNTS_AVAILABLE || accountStatus === 'disabled') {
    return (
      <EmptyState title="Contas indisponíveis nesta versão" action={<button className="btn" onClick={() => navigate('/')}>Ir para o início</button>}>
        Esta é uma versão de demonstração sem servidor. Contas, rating e ranking só funcionam no site com servidor.
      </EmptyState>
    );
  }
  if (accountStatus === 'loading') return <Spinner />;
  if (accountStatus === 'offline') {
    return (
      <EmptyState title="Servidor fora do ar" action={<button className="btn" onClick={() => location.reload()}>Tentar de novo</button>}>
        Não foi possível falar com o servidor das contas. Partidas contra a IA e o treino continuam funcionando.
      </EmptyState>
    );
  }

  return (
    <div className="account">
      <div className="page-head">
        <div>
          <h1>{account ? account.username : 'Sua conta'}</h1>
          <p className="muted">
            {account
              ? `Conta criada em ${new Date(account.createdAt).toLocaleDateString('pt-BR')}.`
              : 'Com uma conta, seu Quartzo, seus itens e seu rating ficam com você em qualquer navegador.'}
          </p>
        </div>
        {account && <a className="btn" href={hrefFor('/ranking')}>Ver ranking</a>}
      </div>
      <PersistenceWarning />
      <SupaNotice />
      {supa.recovery && (
        <section className="panel-block">
          <EmailPasswordForm title="Crie sua nova senha" hint="Você abriu o link de recuperação. Escolha uma senha nova para entrar pelo e-mail." />
        </section>
      )}

      {!account ? (
        supa.needsUsername ? (
          <ChooseUsername />
        ) : emailAvailable && !legacy ? (
          <EmailAuthForms onLegacy={() => setLegacy(true)} />
        ) : (
          <AuthForms emailAvailable={emailAvailable} onBack={emailAvailable ? () => setLegacy(false) : undefined} />
        )
      ) : (
        <>
          <section className="panel-block">
            <h2>Rating</h2>
            <p className="muted small">Começa em 1500 e é provisório nas primeiras partidas. Só partidas online com relógio, entre duas contas, valem rating.</p>
            <RatingCards />
          </section>

          <section className="panel-block">
            <h2>Privacidade</h2>
            <Toggle
              label="Aparecer no ranking público"
              checked={account.public}
              disabled={busy}
              hint="Mostra só o nome de usuário e o rating."
              onChange={async (v) => {
                setBusy(true);
                setError(null);
                try {
                  applyMe(await accountApi.settings({ public: v }));
                } catch (err) {
                  setError(errMsg(err));
                } finally {
                  setBusy(false);
                }
              }}
            />
            {error && <p className="error-text small">{error}</p>}
          </section>

          <section className="panel-block">
            <h2>Partidas online</h2>
            <AccountGames />
          </section>

          <section className="panel-block">
            <h2>Login e senha</h2>
            <p className="muted small">
              {account.methods.email && account.methods.password
                ? 'Você entra pelo e-mail ou pelo nome de usuário.'
                : account.methods.email
                  ? 'Você entra pelo e-mail (ou Google).'
                  : 'Você entra pelo nome de usuário. Sem e-mail, não há como recuperar a senha.'}
            </p>
            {account.methods.email && emailAvailable && <EmailPasswordForm title="Trocar senha do e-mail" />}
            {account.methods.password && (
              <>
                <h3>{account.methods.email ? 'Trocar senha do nome de usuário' : 'Trocar senha'}</h3>
                <ChangePassword />
              </>
            )}
          </section>

          {!account.methods.email && emailAvailable && (
            <section className="panel-block">
              <h2>Ligar um e-mail</h2>
              <LinkEmailForm />
            </section>
          )}

          <section className="panel-block">
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await logout();
                navigate('/conta');
              }}
            >
              Sair da conta
            </button>
            <p className="muted small">Ao sair, este navegador volta a ser um visitante novo, com saldo e itens de visitante.</p>
          </section>
        </>
      )}
    </div>
  );
}
