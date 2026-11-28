import { useEffect, useRef, useState } from 'react';
import type { Color } from 'chess.js';
import { online, ONLINE_AVAILABLE, ONLINE_UNAVAILABLE_MESSAGE, useOnline } from '../../services/online';
import { normalizeCode } from '../../shared/online-protocol';
import { TIME_CONTROLS, getTimeControl } from '../../shared/timeControls';
import { useStore } from '../../state/store';
import { Badge, Spinner } from '../components/common';
import { Piece } from '../pieces/Piece';
import { hrefFor, navigate } from '../router';
import { ACCOUNTS_AVAILABLE } from '../../services/account';
import { useOnlineProfile } from './OnlineGame';

const STATUS_LABEL = { idle: 'Desconectado', connecting: 'Conectando…', open: 'Conectado', closed: 'Reconectando…', unavailable: 'Indisponível' } as const;

export function OnlineLobby() {
  const state = useOnline();
  useOnlineProfile();
  const { identity, account } = useStore();
  const [tc, setTc] = useState('5+0');
  const [color, setColor] = useState<Color | 'random'>('random');
  const [quickTc, setQuickTc] = useState('3+2');
  const [code, setCode] = useState('');
  const waitingFor = useRef<'create' | 'queue' | null>(null);

  // Vai para a sala assim que o servidor criar a sala ou achar um adversário.
  useEffect(() => {
    if (waitingFor.current && state.room) {
      waitingFor.current = null;
      navigate(`/online/${state.room.code}`);
    }
  }, [state.room]);

  if (!ONLINE_AVAILABLE) {
    return (
      <div className="online">
        <h1>Jogar online</h1>
        <div className="notice warn">{ONLINE_UNAVAILABLE_MESSAGE}</div>
      </div>
    );
  }

  const busy = state.status !== 'open';
  const active = state.room && state.room.status !== 'over' ? state.room : null;

  return (
    <div className="online">
      <div className="page-head">
        <div>
          <h1>Jogar online</h1>
          <p className="muted">
            Você joga como <strong>{identity.displayName}</strong>. O servidor confere cada lance e controla o relógio.
          </p>
          <p className="muted small">
            {account
              ? 'Partidas com relógio contra outra conta valem rating. Contra visitantes, ou sem relógio, não valem.'
              : ACCOUNTS_AVAILABLE
                ? <>Como visitante, suas partidas não valem rating. <a href={hrefFor('/conta')}>Entre ou crie uma conta</a> para ter rating e aparecer no ranking.</>
                : null}
          </p>
        </div>
        <Badge tone={state.status === 'open' ? 'ok' : 'soon'}>{STATUS_LABEL[state.status]}</Badge>
      </div>

      {active && (
        <div className="notice info row wrap">
          <span>
            Você tem uma partida {active.status === 'waiting' ? 'esperando adversário' : 'em andamento'} (sala <strong>{active.code}</strong>).
          </span>
          <button type="button" className="btn small primary" onClick={() => navigate(`/online/${active.code}`)}>
            Voltar à sala
          </button>
        </div>
      )}
      {state.error && (
        <div className="notice warn row wrap" role="alert">
          <span>{state.error.message}</span>
          <button type="button" className="btn small" onClick={() => online.clearError()}>
            Ok
          </button>
        </div>
      )}

      <div className="online-grid">
        <section className="panel-block">
          <h2>Jogar com um amigo</h2>
          <p className="muted small">Crie uma sala e mande o link ou o código para quem você quiser.</p>
          <div className="choice-group">
            <span className="field-label">Tempo</span>
            <div className="chips">
              {TIME_CONTROLS.map((t) => (
                <button key={t.id} type="button" className={`chip ${tc === t.id ? 'on' : ''}`} aria-pressed={tc === t.id} onClick={() => setTc(t.id)}>
                  <strong>{t.label}</strong>
                </button>
              ))}
            </div>
          </div>
          <div className="choice-group">
            <span className="field-label">Suas peças</span>
            <div className="chips">
              {(
                [
                  ['w', 'Brancas'],
                  ['b', 'Pretas'],
                  ['random', 'Sorteio'],
                ] as [Color | 'random', string][]
              ).map(([c, label]) => (
                <button key={c} type="button" className={`chip ${color === c ? 'on' : ''}`} aria-pressed={color === c} onClick={() => setColor(c)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => {
              waitingFor.current = 'create';
              online.create(tc, color);
            }}
          >
            Criar sala
          </button>
        </section>

        <section className="panel-block">
          <h2>Entrar com código</h2>
          <p className="muted small">Recebeu um código de 6 letras? Digite aqui.</p>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              const c = normalizeCode(code);
              if (c.length === 6) navigate(`/online/${c}`);
            }}
          >
            <input
              className="code-input"
              id="room-code"
              aria-label="Código da sala"
              value={code}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              placeholder="ABC234"
              autoComplete="off"
              inputMode="text"
            />
            <button type="submit" className="btn primary" disabled={normalizeCode(code).length !== 6}>
              Entrar
            </button>
          </form>

          <h2 className="mt">Partida rápida</h2>
          <p className="muted small">Entre na fila e jogue com quem estiver procurando o mesmo tempo.</p>
          {state.queued ? (
            <div className="searching">
              <Spinner label={`Procurando adversário (${getTimeControl(state.queued).label})…`} />
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  waitingFor.current = null;
                  online.unqueue();
                }}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <>
              <div className="chips">
                {TIME_CONTROLS.filter((t) => t.initialMs > 0).map((t) => (
                  <button key={t.id} type="button" className={`chip ${quickTc === t.id ? 'on' : ''}`} aria-pressed={quickTc === t.id} onClick={() => setQuickTc(t.id)}>
                    <strong>{t.label}</strong>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => {
                  waitingFor.current = 'queue';
                  online.queue(quickTc);
                }}
              >
                Procurar adversário
              </button>
            </>
          )}
        </section>
      </div>

      <section className="notice info">
        <strong className="row">
          <span className="mini-piece">
            <Piece type="n" color="w" set="pieces.traco" />
          </span>
          Fase de testes
        </strong>
        <ul>
          <li>Ainda não há login: você joga como visitante, com o nome do seu perfil.</li>
          <li>Se a internet cair, você tem 60 segundos para voltar à partida antes de perder por abandono.</li>
          <li>Vitórias online rendem Quartzo, registrado pelo servidor (com limite diário nesta fase).</li>
        </ul>
      </section>
    </div>
  );
}
