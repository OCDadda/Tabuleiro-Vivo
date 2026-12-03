/**
 * Partida online. O estado oficial vem do servidor (RoomSnapshot); aqui só
 * desenhamos, enviamos intenções e animamos os lances — dos dois lados.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { online, useOnline } from '../../services/online';
import { DEFAULT_SKIN, EMOTES, cleanSkin, type OnlineSkin, type RoomSnapshot } from '../../shared/online-protocol';
import { getTimeControl } from '../../shared/timeControls';
import { useStore } from '../../state/store';
import { Board, STUCK_TEXT, type Premove } from '../components/Board';
import { Callout, FxLayer, useCallout, useFxQueue } from '../components/Fx';
import { MateScene, mateScenePiece, type ScenePiece } from '../components/MateScene';
import { mateStyle } from '../components/MateFx';
import { Amount, Avatar, ClockFace, EmptyState, Modal, MoveList, PromotionDialog, Spinner } from '../components/common';
import { feedbackFor } from '../moveFeedback';
import { mergeClasses, usePose } from '../usePose';
import { detectEvents } from '../../chess/tactics';
import { idsForHistory } from '../../chess/pieceIds';
import { START_FEN, findKing, opposite, parseUci } from '../../chess/core';
import { Piece } from '../pieces/Piece';
import { sound } from '../../audio/sound';
import { navigate } from '../router';

import { t, tServer } from '../../i18n';
const REASON_PT: Record<string, string> = {
  checkmate: 'Xeque-mate',
  stalemate: 'Afogamento',
  threefold: 'Repetição tripla',
  insufficient: 'Material insuficiente',
  fifty: 'Regra dos 50 lances',
  timeout: 'Tempo esgotado',
  'timeout-draw': 'Tempo esgotado sem material para mate',
  resign: 'Abandono',
  agreement: 'Empate combinado',
  abandon: 'Adversário desconectado',
  aborted: 'Partida cancelada',
};

/** Mantém o nome, avatar e moldura do jogador sincronizados com o servidor. */
export function useOnlineProfile() {
  const { identity, equipped } = useStore();
  useEffect(() => {
    online.setProfile({
      playerId: identity.playerId,
      name: identity.displayName,
      avatar: equipped.avatar,
      frame: equipped.frame,
      skin: cleanSkin(equipped),
    });
  }, [identity.playerId, identity.displayName, equipped]);
}

export function OnlineGame({ code }: { code: string }) {
  const state = useOnline();
  useOnlineProfile();
  const tried = useRef(false);
  const room = state.room && state.room.code === code ? state.room : null;

  useEffect(() => {
    if (state.status === 'open' && !room && !tried.current) {
      tried.current = true;
      online.enter(code);
    }
  }, [state.status, room, code]);

  if (state.status === 'unavailable') {
    return <EmptyState title={t('Online indisponível')}>{t('O modo online precisa do servidor do jogo.')}</EmptyState>;
  }
  if (!room) {
    const err = state.error && ['not_found', 'full', 'bad_token'].includes(state.error.code) ? state.error : null;
    if (err) {
      return (
        <EmptyState
          title={err.code === 'full' ? t('Sala cheia') : t('Sala não encontrada')}
          action={
            <button className="btn primary" onClick={() => (online.clearError(), navigate('/online'))}>
              {t('Voltar ao online')}
            </button>
          }
        >
          {tServer(err.message)}
        </EmptyState>
      );
    }
    return (
      <div className="online-loading">
        <Spinner label={state.status === 'open' ? t('Entrando na sala {code}…', { code: code }) : t('Conectando ao servidor…')} />
      </div>
    );
  }
  if (room.status === 'waiting') return <WaitingRoom room={room} />;
  return <OnlineBoard key={`${room.code}-${room.gameNo}`} room={room} receivedAt={state.roomReceivedAt} lastError={state.error} />;
}

function WaitingRoom({ room }: { room: RoomSnapshot }) {
  const [copied, setCopied] = useState<string | null>(null);
  const link = `${location.origin}${location.pathname}#online--${room.code}`;
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied('erro');
    }
  }
  return (
    <div className="waiting-room">
      <h1>{t('Sala criada')}</h1>
      <p className="muted">{t('Mande o link ou o código para o seu amigo. A partida começa assim que ele entrar.')}</p>
      <div className="room-code" aria-label={t('Código da sala {code}', { code: room.code })}>
        {room.code.split('').map((ch, i) => (
          <span key={i}>{ch}</span>
        ))}
      </div>
      <div className="row wrap center">
        <button type="button" className="btn primary" onClick={() => copy(link, 'link')}>
          {copied === 'link' ? t('Link copiado!') : t('Copiar link')}
        </button>
        <button type="button" className="btn" onClick={() => copy(room.code, 'codigo')}>
          {copied === 'codigo' ? t('Código copiado!') : t('Copiar código')}
        </button>
      </div>
      <p className="muted small selectable">{link}</p>
      {copied === 'erro' && <p className="error-text small">{t('Não deu para copiar automaticamente. Selecione o link acima.')}</p>}
      <p className="muted small">
        {t('Tempo: {label} · Você joga de', { label: getTimeControl(room.timeControlId).label })}{' '}{room.you === 'w' ? 'brancas' : room.you === 'b' ? 'pretas' : '—'}
      </p>
      <Spinner label={t('Aguardando adversário…')} />
      <button
        type="button"
        className="btn"
        onClick={() => {
          online.leave(room.code);
          navigate('/online');
        }}
      >
        {t('Cancelar sala')}
      </button>
      <p className="muted small">{t('Para testar sozinho, abra o link numa janela anônima ou em outro navegador (abas comuns contam como o mesmo jogador).')}</p>
    </div>
  );
}

function OnlineBoard({ room, receivedAt, lastError }: { room: RoomSnapshot; receivedAt: number; lastError: { code: string; at: number } | null }) {
  const store = useStore();
  const { settings, equipped, reducedMotion } = store;
  const you = room.you;
  // Skins de cada lado: as que o servidor confirmou para cada jogador (ou as minhas, se desligado).
  const mine = cleanSkin(equipped);
  const skinOf = (c: Color): OnlineSkin => (settings.onlineSkins === false ? mine : room.players[c]?.skin ?? (c === you ? mine : DEFAULT_SKIN));
  const [orientation, setOrientation] = useState<Color>(you ?? 'w');
  const [pending, setPending] = useState<{ uci: string; ply: number } | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [scene, setScene] = useState<ScenePiece | null>(null);
  const [bubble, setBubble] = useState<{ from: Color; text: string; seq: number } | null>(null);
  const [, setTick] = useState(0);
  const fx = useFxQueue(settings.animations && !reducedMotion, settings.animSpeed);
  const { callout, show } = useCallout();
  const pose = usePose();

  // Lances oficiais + o lance otimista ainda não confirmado pelo servidor.
  const moves = useMemo(
    () => (pending && pending.ply === room.moves.length ? [...room.moves, pending.uci] : room.moves),
    [room.moves, pending],
  );
  useEffect(() => {
    if (pending && room.moves.length > pending.ply) setPending(null);
  }, [room.moves.length, pending]);
  useEffect(() => {
    if (lastError) setPending(null); // servidor recusou: volta ao estado oficial
  }, [lastError?.at]);

  const { chess, history } = useMemo(() => {
    const c = new Chess();
    const h: Move[] = [];
    for (const u of moves) {
      try {
        h.push(c.move(parseUci(u)));
      } catch {
        break;
      }
    }
    return { chess: c, history: h };
  }, [moves]);

  // Animações e sons para cada lance novo (meu ou do adversário).
  const animated = useRef(room.moves.length);
  useEffect(() => {
    if (history.length <= animated.current) {
      animated.current = history.length;
      return;
    }
    animated.current = history.length;
    const m = history[history.length - 1];
    const fb = feedbackFor(m, detectEvents(chess, m), settings, skinOf(m.color), skinOf(opposite(m.color)).pieces);
    fx.push(fb.fx);
    pose.show(fb.pose);
    if (fb.callout) show(fb.callout.text, fb.callout.tone, 1400, fb.callout.avoid);
  }, [history.length]); // eslint-disable-line

  // Emotes.
  const lastEmote = useRef(room.emote?.seq ?? 0);
  useEffect(() => {
    if (!room.emote || room.emote.seq === lastEmote.current) return;
    lastEmote.current = room.emote.seq;
    const text = EMOTES.find((e) => e.id === room.emote!.id)?.text ?? '';
    setBubble({ from: room.emote.from, text, seq: room.emote.seq });
    sound.play('tap');
    const tt = setTimeout(() => setBubble((b) => (b?.seq === room.emote!.seq ? null : b)), 3200);
    return () => clearTimeout(tt);
  }, [room.emote?.seq]); // eslint-disable-line

  // Relógio: redesenha enquanto alguém está pensando.
  const running = room.status === 'playing' && (room.clock?.running || room.players.w?.graceMs != null || room.players.b?.graceMs != null || room.abortInMs != null);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((tt) => tt + 1), 200);
    return () => clearInterval(id);
  }, [running]);
  const elapsed = Date.now() - receivedAt;
  const remaining = (c: Color) => (room.clock ? Math.max(0, room.clock[c] - (room.clock.running === c ? elapsed : 0)) : 0);

  // Fim de partida: cena especial (se houver), depois o resultado.
  const result = room.result;
  const recorded = useRef(false);
  useEffect(() => {
    if (room.status !== 'over' || !result) return;
    if (!recorded.current) {
      recorded.current = true;
      if (result.result && you) {
        const opp = room.players[opposite(you)];
        store.addRecentGame({
          id: `online-${room.code}-${room.gameNo}`,
          date: Date.now(),
          mode: 'online',
          opponent: opp?.name,
          playerColor: you,
          result: result.result,
          reason: result.reason,
          moves: room.moves,
          pgn: chess.pgn(),
          timeControl: getTimeControl(room.timeControlId).label,
        });
      }
      store.refreshWallet();
    }
    const special = result.reason === 'checkmate' && history.length ? mateScenePiece(detectEvents(chess, history[history.length - 1])) : null;
    if (special && settings.specialScenes && settings.animations) {
      const tt = setTimeout(() => setScene(special), 1100);
      return () => clearTimeout(tt);
    }
    const tt = setTimeout(() => setShowResult(true), result.reason === 'checkmate' ? 2000 : 500);
    return () => clearTimeout(tt);
  }, [room.status]); // eslint-disable-line

  const myTurn = room.status === 'playing' && you !== null && chess.turn() === you && !pending;
  const legalMoves = useMemo(() => (myTurn ? chess.moves({ verbose: true }) : []), [chess, myTurn]);

  function onMove(from: Square, to: Square) {
    const cands = legalMoves.filter((m) => m.from === from && m.to === to);
    if (!cands.length) return;
    if (cands.some((m) => m.promotion)) {
      if (settings.autoQueen) send(`${from}${to}q`);
      else setPromotion({ from, to });
      return;
    }
    send(`${from}${to}`);
  }
  // Pré-lance online: armado na vez do adversário, enviado assim que chega a sua vez.
  const [premove, setPremove] = useState<Premove | null>(null);
  const canPremove = settings.premoves && room.status === 'playing' && you !== null && chess.turn() !== you && !pending;
  useEffect(() => {
    if (!premove) return;
    if (room.status !== 'playing') return setPremove(null);
    if (!myTurn) return;
    const cands = legalMoves.filter((m) => m.from === premove.from && m.to === premove.to);
    setPremove(null);
    if (cands.length) send(`${premove.from}${premove.to}${cands.some((m) => m.promotion) ? 'q' : ''}`);
    else setTimeout(() => show(t('Pré-lance cancelado: não é mais possível'), 'info', 1800), 1300);
  }, [myTurn, room.status]); // eslint-disable-line

  function send(uci: string) {
    const ply = room.moves.length;
    setPending({ uci, ply });
    online.move(room.code, uci, ply);
  }

  // Classes de fim de partida.
  const squareClass: Partial<Record<Square, string>> = {};
  const pieceClass: Partial<Record<Square, string>> = {};
  if (result?.reason === 'checkmate' && history.length) {
    const ev = detectEvents(chess, history[history.length - 1]).find((e) => e.type === 'checkmate');
    if (ev && ev.type === 'checkmate') {
      squareClass[ev.kingSquare] = 'mated';
      squareClass[ev.matingSquare] = 'mating';
      pieceClass[ev.kingSquare] = mateStyle(skinOf(ev.winner).mateFx).kingClass;
      pieceClass[ev.matingSquare] = 'mating-piece';
    }
  }
  const checkSq = chess.inCheck() && !chess.isCheckmate() ? findKing(chess, chess.turn()) : null;
  const last = history[history.length - 1];
  const opp = you ? opposite(you) : 'b';
  const top = opposite(orientation);

  const captured = useMemo(() => {
    const by: Record<Color, PieceSymbol[]> = { w: [], b: [] };
    history.forEach((m) => m.captured && by[m.color].push(m.captured));
    return by;
  }, [history]);

  function renderBar(color: Color) {
    const p = room.players[color];
    const isTurn = room.status === 'playing' && chess.turn() === color;
    const ms = remaining(color);
    const grace = p?.graceMs != null ? Math.max(0, p.graceMs - elapsed) : null;
    return (
      <div className={`player-bar ${isTurn ? 'turn' : ''}`}>
        <div className="pb-left">
          <Avatar avatarId={p?.avatar ?? 'avatar.torre'} frameId={p?.frame ?? 'frame.simples'} size={36} />
          <div>
            <div className="pb-name">
              <span className={`color-dot ${color}`} aria-hidden="true" />
              {p?.name ?? '—'}
              {p?.rating != null && <span className="pb-rating">{p.rating}</span>}
              {color === you && <span className="pb-tag">{t('você')}</span>}
              {p && !p.connected && <span className="pb-tag warn">{t('desconectado')}{grace != null ? ` · ${Math.ceil(grace / 1000)}s` : ''}</span>}
            </div>
            <div className="captured">
              {captured[color].map((pc, i) => (
                <span key={i} className="cap-piece">
                  <Piece type={pc} color={opposite(color)} set={skinOf(opposite(color)).pieces} />
                </span>
              ))}
            </div>
          </div>
          {bubble && bubble.from === color && (
            <span key={bubble.seq} className="emote-bubble" role="status">
              {bubble.text}
            </span>
          )}
        </div>
        {room.clock && <ClockFace ms={ms} active={isTurn && room.clock.running === color} low={ms < 20_000} />}
      </div>
    );
  }

  const status = (() => {
    if (result) {
      if (result.reason === 'aborted') return { text: t('Partida cancelada (sem lances suficientes)'), tone: 'draw' };
      if (!result.winner) return { text: t('Empate · {v}', { v: t(REASON_PT[result.reason]) }), tone: 'draw' };
      return { text: `${result.winner === you ? t('Você venceu') : t('Você perdeu')} · ${t(REASON_PT[result.reason])}`, tone: result.winner === you ? 'win' : 'check' };
    }
    if (chess.inCheck()) return { text: chess.turn() === you ? t('Xeque! Sua vez') : t('Xeque!'), tone: 'check' };
    if (pending) return { text: t('Enviando lance…'), tone: 'wait' };
    if (room.abortInMs != null && chess.turn() === you) {
      return { text: t('Sua vez — faça o primeiro lance em {ceil}s', { ceil: Math.ceil(Math.max(0, room.abortInMs - elapsed) / 1000) }), tone: 'turn' };
    }
    return chess.turn() === you ? { text: t('Sua vez'), tone: 'turn' } : { text: t('Vez de {v}', { v: room.players[opp]?.name ?? 'adversário' }), tone: 'wait' };
  })();

  const resultTitle = !result ? '' : result.reason === 'aborted' ? t('Partida cancelada') : !result.winner ? t('Empate') : result.winner === you ? t('Você venceu!') : t('Você perdeu');
  const oppOffered = room.drawOffer === opp;
  const iOffered = room.drawOffer === you;
  const oppRematch = room.rematchOffer === opp;
  const iRematch = room.rematchOffer === you;

  return (
    <div className="game-layout bars-side">
      <section className="board-col" aria-label={t('Partida online')}>
        {renderBar(top)}
        <div className="board-wrap">
          <Board
            fen={chess.fen()}
            ids={idsForHistory(START_FEN, history)}
            orientation={orientation}
            movable={myTurn ? you : null}
            premoveColor={canPremove ? you : null}
            premove={premove}
            onPremove={setPremove}
            legalMoves={legalMoves}
            lastMove={last ? { from: last.from, to: last.to } : null}
            checkSquare={checkSq}
            onMove={onMove}
            onStuck={(_, reason) => show(STUCK_TEXT[reason], 'info', 1800)}
            moveStyle={skinOf(last?.color ?? you ?? 'w').moveFx}
            boardClass={result?.reason === 'checkmate' && result.winner && settings.animations && !reducedMotion ? mateStyle(skinOf(result.winner).mateFx).boardClass : undefined}
            pieceSet={equipped.pieces}
            boardTheme={equipped.board}
            pieceSets={{ w: skinOf('w').pieces, b: skinOf('b').pieces }}
            boardHalves={{ w: skinOf('w').board, b: skinOf('b').board }}
            showLegal={settings.showLegalMoves}
            showCoords={settings.showCoordinates}
            squareClass={squareClass}
            pieceClass={mergeClasses(pose.classes, pieceClass)}
            overlay={
              <>
                <FxLayer items={fx.items} orientation={orientation} />
                <Callout callout={callout} orientation={orientation} />
              </>
            }
          />
          {scene && result?.winner && (
            <MateScene
              piece={scene}
              winner={result.winner}
              pieceSet={skinOf(result.winner).pieces}
              reduced={reducedMotion}
              onDone={() => {
                setScene(null);
                setShowResult(true);
              }}
            />
          )}
        </div>
        {renderBar(orientation)}
      </section>

      <aside className="side-panel">
        <div className={`status-card tone-${status.tone}`} aria-live="polite">
          {status.text}
        </div>

        {oppOffered && room.status === 'playing' && (
          <div className="offer-box">
            <span>{room.players[opp]?.name}{' '}{t('propõe empate.')}</span>
            <div className="row">
              <button type="button" className="btn small primary" onClick={() => online.draw(room.code, 'accept')}>
                {t('Aceitar')}
              </button>
              <button type="button" className="btn small" onClick={() => online.draw(room.code, 'decline')}>
                {t('Recusar')}
              </button>
            </div>
          </div>
        )}

        <div className="panel-block">
          <div className="panel-head">
            <h3>{t('Lances')}</h3>
            <span className="muted small">
              {t('Online · {label} · sala {code}', { label: getTimeControl(room.timeControlId).label, code: room.code })}
              {room.rated ? ' · vale rating' : ''}
            </span>
          </div>
          <MoveList moves={history} notation={settings.notation} />
        </div>

        <div className="emote-row" aria-label={t('Emotes')}>
          {EMOTES.map((e) => (
            <button key={e.id} type="button" className="emote-btn" onClick={() => online.emote(room.code, e.id)} disabled={you === null}>
              {e.text}
            </button>
          ))}
        </div>

        <div className="controls">
          {room.status === 'playing' ? (
            <>
              <button type="button" className="btn" onClick={() => online.draw(room.code, 'offer')} disabled={iOffered || room.moves.length < 2}>
                {iOffered ? t('Empate proposto') : '½ Propor empate'}
              </button>
              <button type="button" className="btn danger" onClick={() => setConfirmResign(true)}>
                ⚑ {room.moves.length < 2 ? t('Cancelar') : t('Abandonar')}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn primary" onClick={() => setShowResult(true)}>
                {t('Ver resultado')}
              </button>
              <button
                type="button"
                className="btn"
                disabled={iRematch || !room.players[opp]}
                onClick={() => online.rematch(room.code, oppRematch ? 'accept' : 'offer')}
              >
                {oppRematch ? t('Aceitar revanche') : iRematch ? t('Revanche proposta') : t('Revanche')}
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={() => setOrientation((o) => opposite(o))}>
            {t('⇅ Girar')}
          </button>
        </div>
        {room.status === 'over' && oppRematch && <p className="muted small">{room.players[opp]?.name}{' '}{t('quer revanche (com as cores trocadas).')}</p>}
        <p className="muted small">{t('O servidor confere cada lance e controla o relógio. Se cair a conexão, você tem 60 s para voltar.')}</p>
      </aside>

      {promotion && (
        <PromotionDialog
          color={you ?? 'w'}
          pieceSet={equipped.pieces}
          onCancel={() => setPromotion(null)}
          onPick={(p) => {
            send(`${promotion.from}${promotion.to}${p}`);
            setPromotion(null);
          }}
        />
      )}

      {confirmResign && (
        <Modal
          title={room.moves.length < 2 ? t('Cancelar a partida?') : t('Abandonar a partida?')}
          onClose={() => setConfirmResign(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmResign(false)}>
                {t('Continuar jogando')}
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  online.resign(room.code);
                  setConfirmResign(false);
                }}
              >
                {room.moves.length < 2 ? t('Cancelar partida') : t('Abandonar')}
              </button>
            </>
          }
        >
          <p>{room.moves.length < 2 ? t('Antes do segundo lance, a partida é só cancelada, sem vencedor.') : t('A vitória será de {name}.', { name: room.players[opp]?.name })}</p>
        </Modal>
      )}

      {showResult && result && (
        <Modal
          title={resultTitle}
          onClose={() => setShowResult(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setShowResult(false)}>
                {t('Ver tabuleiro')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  online.leave(room.code);
                  navigate('/online');
                }}
              >
                {t('Sair da sala')}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={iRematch || !room.players[opp]}
                onClick={() => online.rematch(room.code, oppRematch ? 'accept' : 'offer')}
              >
                {oppRematch ? t('Aceitar revanche') : iRematch ? t('Revanche proposta…') : t('Revanche')}
              </button>
            </>
          }
        >
          <div className="result-body">
            <p className="result-reason">
              {t(REASON_PT[result.reason])}
              {result.result ? ` · ${result.result.replace(/1\/2/g, '½')}` : ''}
            </p>
            {room.yourRatingChange && (
              <div className="rating-change">
                {t('Rating {before} →', { before: room.yourRatingChange.before })}{' '}<strong>{room.yourRatingChange.after}</strong>{' '}
                <span className={room.yourRatingChange.after >= room.yourRatingChange.before ? 'pos' : 'neg'}>
                  ({room.yourRatingChange.after >= room.yourRatingChange.before ? '+' : ''}
                  {room.yourRatingChange.after - room.yourRatingChange.before})
                </span>
              </div>
            )}
            {room.yourReward ? (
              <div className={`reward-box ${room.yourReward.granted ? 'status-done' : 'status-ineligible'}`}>
                {room.yourReward.granted ? <Amount n={room.yourReward.granted} signed /> : null}
                <span>{room.yourReward.granted ? t('{reason} — registrado pelo servidor.', { reason: tServer(room.yourReward.reason) }) : tServer(room.yourReward.reason)}</span>
              </div>
            ) : (
              result.result && <div className="reward-box status-ineligible">{t('Sem recompensa nesta partida.')}</div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
