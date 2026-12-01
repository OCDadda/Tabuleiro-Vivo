import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { useChessGame, type GameConfig } from '../../game/useChessGame';
import { Board, STUCK_TEXT } from '../components/Board';
import { Callout, FxLayer, useCallout, useFxQueue } from '../components/Fx';
import { MateScene, mateScenePiece, type ScenePiece } from '../components/MateScene';
import { mateStyle } from '../components/MateFx';
import type { Premove } from '../components/Board';
import { LastMoveCard } from '../components/LastMoveCard';
import { GameReview } from '../components/GameReview';
import { ResultCard } from '../components/ResultCard';
import { useMoveAnalysis } from '../../analysis/useMoveAnalysis';
import { MOVE_CLASS_INFO } from '../../analysis/classify';
import { CoachBubble, Avatar, ClockFace, Modal, MoveList, PromotionDialog, Amount } from '../components/common';
import { Piece } from '../pieces/Piece';
import { useStore } from '../../state/store';
import { feedbackFor } from '../moveFeedback';
import { mergeClasses, usePose } from '../usePose';
import { COLOR_NAME_PT, END_REASON_PT, PIECE_VALUE, START_FEN, findKing, opposite } from '../../chess/core';
import { AI_LEVELS } from '../../chess/ai';
import { pickLine, trainerForLevel } from '../../shared/trainers';
import { getItem } from '../../shared/catalog';
import { economy, EconomyError } from '../../services/economy';

interface Props {
  config: GameConfig;
  onRestart(config: GameConfig): void;
}

type RewardState = { status: 'idle' | 'pending' | 'done' | 'error' | 'ineligible'; text?: string; amount?: number; unlocked?: string[] };

export function Game({ config, onRestart }: Props) {
  const store = useStore();
  const { settings, equipped, reducedMotion } = store;
  const game = useChessGame(config, settings.aiSpeed);
  const [orientation, setOrientation] = useState<Color>(config.mode === 'ai' ? config.playerColor : 'w');
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [scene, setScene] = useState<ScenePiece | 'none' | 'done'>('none');
  const [showResult, setShowResult] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [reward, setReward] = useState<RewardState>({ status: 'idle' });
  const fx = useFxQueue(settings.animations && !reducedMotion, settings.animSpeed);
  const { callout, show: showCallout } = useCallout();
  const pose = usePose();
  // Pré-lance: só contra a IA, enquanto ela pensa.
  const [premove, setPremove] = useState<Premove | null>(null);
  const canPremove = settings.premoves && config.mode === 'ai' && !game.result && game.turn !== config.playerColor;
  useEffect(() => {
    if (!premove) return;
    if (game.result || config.mode !== 'ai') return setPremove(null);
    if (game.movable !== config.playerColor) return;
    // Chegou a vez: executa se ainda for legal; senão, cancela com aviso.
    const cands = game.legalMoves.filter((m) => m.from === premove.from && m.to === premove.to);
    setPremove(null);
    if (cands.length) {
      const uci = `${premove.from}${premove.to}${cands.some((m) => m.promotion) ? 'q' : ''}`;
      setTimeout(() => game.applyMove(uci), 60);
    } else {
      // Depois do aviso do lance do adversário (ex.: xeque), para não ser encoberto.
      setTimeout(() => showCallout('Pré-lance cancelado: não é mais possível', 'info', 1800), 1300);
    }
  }, [game.movable, game.result]); // eslint-disable-line
  // Desfazer apaga o pré-lance armado.
  const prevPlies = useRef(game.records.length);
  useEffect(() => {
    if (game.records.length < prevPlies.current) setPremove(null);
    prevPlies.current = game.records.length;
  }, [game.records.length]);
  // Classificação dos lances (Stockfish), só depois de cada lance — nunca sugere o próximo.
  const moveObjs = useMemo(() => game.records.map((r) => r.move), [game.records]);
  const analysis = useMoveAnalysis(moveObjs, START_FEN, settings.moveAnalysis);
  const marks = analysis.byPly.map((a) => (a && typeof a === 'object' ? { glyph: MOVE_CLASS_INFO[a.cls].glyph, color: MOVE_CLASS_INFO[a.cls].color, name: MOVE_CLASS_INFO[a.cls].name } : null));
  const lastAnalysis = analysis.byPly[game.records.length - 1];
  const badge =
    game.lastRecord && lastAnalysis && typeof lastAnalysis === 'object'
      ? { square: game.lastRecord.move.to, glyph: MOVE_CLASS_INFO[lastAnalysis.cls].glyph, color: MOVE_CLASS_INFO[lastAnalysis.cls].color, label: MOVE_CLASS_INFO[lastAnalysis.cls].name }
      : null;
  const handledPly = useRef(0);

  // Reações a cada lance novo (efeitos, sons, rótulos).
  useEffect(() => {
    const rec = game.lastRecord;
    if (!rec || game.records.length <= handledPly.current) {
      handledPly.current = game.records.length;
      return;
    }
    handledPly.current = game.records.length;
    const fb = feedbackFor(rec.move, rec.events, settings, equipped);
    fx.push(fb.fx);
    pose.show(fb.pose);
    if (fb.callout) showCallout(fb.callout.text, fb.callout.tone, 1400, fb.callout.avoid);
  }, [game.records.length]);

  // Encerramento.
  const result = game.result;
  useEffect(() => {
    if (!result) {
      setShowResult(false);
      setScene('none');
      setReward({ status: 'idle' });
      return;
    }
    const special = result.reason === 'checkmate' && game.lastRecord ? mateScenePiece(game.lastRecord.events) : null;
    if (special && settings.specialScenes && settings.animations) {
      // O encerramento no tabuleiro aparece primeiro; depois entra a cena especial.
      const t = setTimeout(() => setScene(special), 1100);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => setShowResult(true), result.reason === 'checkmate' && !reducedMotion ? 2200 : 400);
      return () => clearTimeout(t);
    }
  }, [result]);

  // Registro da partida e recompensa (conferida pelo servidor).
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!result) {
      reported.current = null;
      return;
    }
    const moves = game.uciMoves();
    // Garante um único registro por resultado (efeitos podem rodar duas vezes em desenvolvimento).
    const key = `${result.reason}:${moves.join(',')}`;
    if (reported.current === key) return;
    reported.current = key;
    store.addRecentGame({
      id: `${Date.now()}`,
      date: Date.now(),
      mode: config.mode,
      aiLevel: config.mode === 'ai' ? config.aiLevel : undefined,
      playerColor: config.playerColor,
      result: result.result,
      reason: result.reason,
      moves,
      pgn: game.pgn(),
      timeControl: game.timeControl.label,
    });
    const verifiable = ['checkmate', 'stalemate', 'threefold', 'insufficient', 'fifty'].includes(result.reason);
    if (!verifiable) {
      setReward({ status: 'ineligible', text: 'Recompensas valem para partidas encerradas por xeque-mate ou empate pelas regras, que o servidor consegue conferir.' });
      return;
    }
    setReward({ status: 'pending' });
    economy
      .rewardGame({ mode: config.mode, aiLevel: config.aiLevel, playerColor: config.playerColor, moves })
      .then((r) => {
        store.setWallet(r.wallet);
        setReward({ status: 'done', amount: r.granted, text: r.reason, unlocked: r.unlocked });
      })
      .catch((e: EconomyError) =>
        setReward(
          e.code === 'too_short' || e.code === 'not_finished'
            ? { status: 'ineligible', text: `${e.message} (mínimo de 5 lances por lado).` }
            : { status: 'error', text: e.message },
        ),
      );
  }, [result]);

  const onMove = useCallback(
    (from: Square, to: Square) => {
      const candidates = game.legalMoves.filter((m) => m.from === from && m.to === to);
      if (candidates.length === 0) return;
      if (candidates.some((m) => m.promotion)) {
        if (settings.autoQueen) game.applyMove(`${from}${to}q`);
        else setPromotion({ from, to });
        return;
      }
      game.applyMove(`${from}${to}`);
    },
    [game, settings.autoQueen],
  );

  const checkSquare = game.inCheck ? findKing(game.chess, game.turn) : null;

  // Classes de encerramento no tabuleiro.
  const { squareClass, pieceClass } = useMemo(() => {
    const sc: Partial<Record<Square, string>> = {};
    const pc: Partial<Record<Square, string>> = {};
    if (result?.reason === 'checkmate' && game.lastRecord) {
      const ev = game.lastRecord.events.find((e) => e.type === 'checkmate');
      if (ev && ev.type === 'checkmate') {
        sc[ev.kingSquare] = 'mated';
        sc[ev.matingSquare] = 'mating';
        pc[ev.kingSquare] = mateStyle(equipped.mateFx).kingClass;
        pc[ev.matingSquare] = 'mating-piece';
      }
    }
    return { squareClass: sc, pieceClass: pc };
  }, [result, game.lastRecord, equipped.mateFx]);

  // Material capturado.
  const captured = useMemo(() => {
    const byColor: Record<Color, PieceSymbol[]> = { w: [], b: [] };
    for (const r of game.records) if (r.move.captured) byColor[r.move.color].push(r.move.captured);
    const score = (c: Color) => byColor[c].reduce((s, p) => s + PIECE_VALUE[p], 0) + game.records.filter((r) => r.move.color === c && r.move.promotion).reduce((s, r) => s + PIECE_VALUE[r.move.promotion!] - 1, 0);
    return { byColor, diff: score('w') - score('b') };
  }, [game.records]);

  const aiInfo = AI_LEVELS.find((l) => l.level === config.aiLevel)!;
  const trainer = trainerForLevel(config.aiLevel);
  // Falas do treinador: uma no início e outra no fim (fixadas para não mudar a cada render).
  const [startLine] = useState(() => pickLine(trainer.lines.start));
  const endLine = useMemo(() => {
    if (!result || config.mode !== 'ai') return '';
    if (!result.winner) return pickLine(trainer.lines.draw);
    return pickLine(result.winner === config.playerColor ? trainer.lines.playerWins : trainer.lines.trainerWins);
  }, [result, config.mode, config.playerColor, trainer]);
  function playerLabel(c: Color) {
    if (config.mode === 'local') return COLOR_NAME_PT[c];
    return c === config.playerColor ? store.identity.displayName : trainer.name;
  }

  function renderPlayerBar(color: Color) {
    const isTurn = !result && game.turn === color;
    const ms = game.remaining(color);
    const adv = color === 'w' ? captured.diff : -captured.diff;
    const isHuman = config.mode === 'local' || color === config.playerColor;
    return (
      <div className={`player-bar ${isTurn ? 'turn' : ''}`}>
        <div className="pb-left">
          {isHuman ? (
            <Avatar avatarId={config.mode === 'ai' ? equipped.avatar : 'avatar.torre'} frameId={config.mode === 'ai' ? equipped.frame : 'frame.simples'} size={36} />
          ) : (
            <Avatar avatarId={trainer.avatarItemId} frameId="frame.simples" size={36} />
          )}
          <div>
            <div className="pb-name">
              <span className={`color-dot ${color}`} aria-hidden="true" />
              {playerLabel(color)}
              {!isHuman && <span className="pb-tag">IA nível {config.aiLevel}</span>}
              {!isHuman && game.aiThinking && <span className="thinking">pensando…</span>}
            </div>
            <div className="captured" aria-label="Peças capturadas">
              {captured.byColor[color].sort((a, b) => PIECE_VALUE[b] - PIECE_VALUE[a]).map((p, i) => (
                <span key={i} className="cap-piece">
                  <Piece type={p} color={opposite(color)} set={equipped.pieces} />
                </span>
              ))}
              {adv > 0 && <span className="adv">+{adv}</span>}
            </div>
          </div>
        </div>
        {game.hasClock && <ClockFace ms={ms} active={isTurn && game.clockRunning} low={ms < 20_000} />}
      </div>
    );
  }

  const status = (() => {
    if (result) {
      const head = result.winner ? `Vitória das ${COLOR_NAME_PT[result.winner]}` : 'Empate';
      return { text: `${head} · ${END_REASON_PT[result.reason]}`, tone: result.winner ? 'win' : 'draw' };
    }
    if (game.inCheck) return { text: `Xeque! Vez das ${COLOR_NAME_PT[game.turn]}`, tone: 'check' };
    if (game.aiThinking) return { text: `${trainer.name} está pensando…`, tone: 'wait' };
    if (config.mode === 'ai') return { text: game.turn === config.playerColor ? 'Sua vez' : `Vez de ${trainer.name}`, tone: 'turn' };
    return { text: `Vez das ${COLOR_NAME_PT[game.turn]}`, tone: 'turn' };
  })();

  const canUndo = game.records.length > 0 && !(result && ['timeout', 'timeout-draw', 'resign'].includes(result.reason)) && !(config.mode === 'ai' && game.turn === config.playerColor && game.records.length < 2);
  const top = opposite(orientation);

  const resultTitle = (() => {
    if (!result) return '';
    if (!result.winner) return 'Empate';
    if (config.mode === 'ai') return result.winner === config.playerColor ? 'Você venceu!' : 'A IA venceu';
    return `Vitória das ${COLOR_NAME_PT[result.winner]}`;
  })();

  // Resumo rápido para o cartão do fim (se a classificação já terminou durante a partida).
  const reviewStats = (() => {
    if (!settings.moveAnalysis || config.mode !== 'ai') return null;
    const mine = analysis.byPly.filter((_, i) => game.records[i]?.move.color === config.playerColor);
    if (!mine.length || mine.some((a) => !a || typeof a !== 'object')) return null;
    const list = mine as Exclude<(typeof mine)[number], 'pending' | 'error' | undefined>[];
    const count = (c: string) => list.filter((a) => typeof a === 'object' && a.cls === c).length;
    return { brilliant: count('brilliant') + count('great'), best: count('best') + count('excellent'), errors: count('mistake') + count('blunder') };
  })();

  if (reviewing && result) {
    return (
      <GameReview
        moves={moveObjs}
        startFen={START_FEN}
        orientation={orientation}
        names={{ w: playerLabel('w'), b: playerLabel('b') }}
        result={`${resultTitle} · ${END_REASON_PT[result.reason]} · ${result.result.replace(/1\/2/g, '½')}`}
        onClose={() => setReviewing(false)}
      />
    );
  }

  return (
    <div className={`game-layout bars-side ${result && !result.winner ? 'is-draw' : ''}`}>
      <section className="board-col" aria-label="Partida">
        {renderPlayerBar(top)}
        <div className="board-wrap">
          <Board
            fen={game.fen}
            ids={game.ids}
            orientation={orientation}
            movable={game.movable}
            legalMoves={game.legalMoves}
            lastMove={game.lastRecord ? { from: game.lastRecord.move.from, to: game.lastRecord.move.to } : null}
            checkSquare={result?.reason === 'checkmate' ? null : checkSquare}
            onMove={onMove}
            onStuck={(_, reason) => showCallout(STUCK_TEXT[reason], 'info', 1800)}
            premoveColor={canPremove ? config.playerColor : null}
            premove={premove}
            onPremove={setPremove}
            moveStyle={equipped.moveFx}
            badge={badge}
            boardClass={result?.reason === 'checkmate' && settings.animations && !reducedMotion ? mateStyle(equipped.mateFx).boardClass : undefined}
            pieceSet={equipped.pieces}
            boardTheme={equipped.board}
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
          {scene !== 'none' && scene !== 'done' && result?.winner && (
            <MateScene
              piece={scene}
              winner={result.winner}
              pieceSet={equipped.pieces}
              reduced={reducedMotion}
              onDone={() => {
                setScene('done');
                setShowResult(true);
              }}
            />
          )}
        </div>
        {renderPlayerBar(orientation)}
      </section>

      <aside className="side-panel">
        <div className={`status-card tone-${status.tone}`} aria-live="polite">
          {status.text}
        </div>
        {config.mode === 'ai' && !result && game.records.length < 4 && <CoachBubble trainer={trainer} text={startLine} />}
        <LastMoveCard
          move={game.lastRecord?.move ?? null}
          ply={game.records.length}
          analysis={analysis.byPly[game.records.length - 1]}
          notation={settings.notation}
          pieceSet={equipped.pieces}
          enabled={settings.moveAnalysis}
          engineStatus={analysis.status}
        />
        <div className="panel-block">
          <div className="panel-head">
            <h3>Lances</h3>
            <span className="muted small">
              {config.mode === 'ai' ? `IA ${aiInfo.name}` : 'Partida local'} · {game.timeControl.label}
            </span>
          </div>
          <MoveList moves={moveObjs} notation={settings.notation} marks={marks} />
        </div>
        <div className="controls">
          <button type="button" className="btn" onClick={game.undo} disabled={!canUndo}>
            ↶ Desfazer
          </button>
          <button type="button" className="btn" onClick={() => setOrientation((o) => opposite(o))}>
            ⇅ Girar
          </button>
          {config.mode === 'local' && (
            <button type="button" className="btn" onClick={game.agreeDraw} disabled={!!result || game.records.length === 0}>
              ½ Empate combinado
            </button>
          )}
          <button type="button" className="btn danger" onClick={() => setConfirmResign(true)} disabled={!!result}>
            ⚑ Abandonar
          </button>
          {result && (
            <>
              <button type="button" className="btn primary" onClick={() => setReviewing(true)}>
                Revisar partida
              </button>
              <button type="button" className="btn" onClick={() => setShowResult(true)}>
                Ver resultado
              </button>
            </>
          )}
        </div>
        <p className="muted small">
          {config.mode === 'ai'
            ? 'IA simples criada para partidas casuais — não é um motor profissional.'
            : 'Dois jogadores no mesmo aparelho. Desfazer volta um lance.'}
        </p>
      </aside>

      {promotion && (
        <PromotionDialog
          color={game.turn}
          pieceSet={equipped.pieces}
          onCancel={() => setPromotion(null)}
          onPick={(p) => {
            game.applyMove(`${promotion.from}${promotion.to}${p}`);
            setPromotion(null);
          }}
        />
      )}

      {confirmResign && (
        <Modal
          title="Abandonar a partida?"
          onClose={() => setConfirmResign(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmResign(false)}>
                Continuar jogando
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  game.resign(config.mode === 'ai' ? config.playerColor : game.turn);
                  setConfirmResign(false);
                }}
              >
                Abandonar
              </button>
            </>
          }
        >
          <p>{config.mode === 'local' ? `As ${COLOR_NAME_PT[game.turn]} vão abandonar.` : 'A vitória será da IA.'}</p>
        </Modal>
      )}

      {showResult && result && (
        <ResultCard
          title={resultTitle}
          tone={!result.winner ? 'draw' : config.mode === 'local' || result.winner === config.playerColor ? 'win' : 'loss'}
          subtitle={`${END_REASON_PT[result.reason]} · ${result.result.replace(/1\/2/g, '½')}`}
          score={result.result.replace(/1\/2/g, '½').split('-')}
          players={(['w', 'b'] as const).map((c) => ({
            color: c,
            name: playerLabel(c),
            avatar:
              config.mode === 'local' ? null : c === config.playerColor ? { id: equipped.avatar, frame: equipped.frame } : { id: trainer.avatarItemId, frame: 'frame.simples' },
            winner: result.winner === c,
          }))}
          onClose={() => setShowResult(false)}
          onReview={() => {
            setShowResult(false);
            setReviewing(true);
          }}
          onNewGame={() => onRestart(config)}
          onRematch={config.mode === 'ai' ? () => onRestart({ ...config, playerColor: opposite(config.playerColor) }) : undefined}
          rematchLabel={`Revanche com ${config.playerColor === 'w' ? 'pretas' : 'brancas'}`}
          stats={reviewStats}
        >
          {config.mode === 'ai' && endLine && <CoachBubble trainer={trainer} text={endLine} />}
          {reward.unlocked?.map((id) => (
            <div key={id} className="unlock-box">
              <Avatar avatarId={id} frameId="frame.louro" size={48} />
              <span>
                <strong>Avatar desbloqueado!</strong> {getItem(id)?.name} agora está na sua coleção.
              </span>
              <button type="button" className="btn small primary" onClick={() => store.equip(id)} disabled={equipped.avatar === id}>
                {equipped.avatar === id ? 'Equipado' : 'Equipar'}
              </button>
            </div>
          ))}
          {reward.status !== 'idle' && (
            <div className={`rc-reward status-${reward.status}`}>
              {reward.status === 'pending' && <span>Registrando a recompensa…</span>}
              {reward.status === 'done' && (
                <>
                  {reward.amount ? <Amount n={reward.amount} signed /> : null}
                  <span>{reward.text}</span>
                </>
              )}
              {reward.status === 'error' && <span>Recompensa não registrada: {reward.text}</span>}
              {reward.status === 'ineligible' && <span>{reward.text}</span>}
            </div>
          )}
        </ResultCard>
      )}
      {config.mode === 'ai' && game.records.length === 0 && config.playerColor === 'b' && (
        <span className="sr-only">A IA joga com as brancas e fará o primeiro lance.</span>
      )}
    </div>
  );
}
