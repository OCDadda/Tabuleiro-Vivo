/**
 * Galeria de animações: dispara cada efeito do jogo num tabuleiro de
 * demonstração, um por vez ou todos em sequência, com os sons.
 * Usa exatamente os mesmos componentes e detecções das partidas.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import { SCENARIOS, type Scenario } from '../showcase/scenarios';
import { Board } from '../components/Board';
import { Callout, FxLayer, useCallout, useFxQueue } from '../components/Fx';
import { MateScene, SCENE_MS } from '../components/MateScene';
import { mateStyle } from '../components/MateFx';
import { feedbackFor } from '../moveFeedback';
import { mergeClasses, usePose } from '../usePose';
import { detectEvents } from '../../chess/tactics';
import { idsForHistory } from '../../chess/pieceIds';
import { findKing, parseUci } from '../../chess/core';
import { useStore } from '../../state/store';
import { sound, SOUND_LABELS, type SoundName } from '../../audio/sound';
import { navigate } from '../router';
import { GalleryTabs } from './SoundLab';

import { t } from '../../i18n';
const STEP_MS = 850;
const FIRST_MS = 450;

function scenarioLength(s: Scenario) {
  return FIRST_MS + s.moves.length * STEP_MS + (s.scene ? SCENE_MS[s.scene] + 1200 : s.expect?.type === 'checkmate' ? 2800 : 1800);
}

const SOUND_ORDER: SoundName[] = ['start', 'move', 'capture', 'castle', 'check', 'fork', 'promote', 'mate', 'draw', 'correct', 'wrong', 'coin'];

export function Showcase() {
  const { settings, equipped, reducedMotion } = useStore();
  const [current, setCurrent] = useState<Scenario>(SCENARIOS[0]);
  const [step, setStep] = useState(0);
  const [scene, setScene] = useState(false);
  const [playingAll, setPlayingAll] = useState(false);
  const fx = useFxQueue(settings.animations && !reducedMotion, settings.animSpeed);
  const { callout, show } = useCallout();
  const pose = usePose();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // A sequência do "Tocar todas" tem timers próprios: cada roteiro limpa só os seus.
  const seqTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      seqTimers.current.forEach(clearTimeout);
    },
    [],
  );

  // Na galeria, os destaques táticos e as poses aparecem mesmo se estiverem desligados nas partidas.
  const demoSettings = useMemo(() => ({ ...settings, tacticalFx: true, threatFx: true }), [settings]);

  const { chess, moves } = useMemo(() => {
    const c = new Chess(current.fen);
    const ms: Move[] = current.moves.slice(0, step).map((u) => c.move(parseUci(u)));
    return { chess: c, moves: ms };
  }, [current, step]);

  const demoEquip = { ...equipped, ...current.equip };

  function clearAll() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    fx.clear();
    pose.clear();
    setScene(false);
  }

  function play(s: Scenario) {
    clearAll();
    setCurrent(s);
    setStep(0);
    const equipNow = { ...equipped, ...s.equip };
    s.moves.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => {
          const c = new Chess(s.fen);
          s.moves.slice(0, i).forEach((u) => c.move(parseUci(u)));
          const m = c.move(parseUci(s.moves[i]));
          const events = detectEvents(c, m);
          const fb = feedbackFor(m, events, demoSettings, equipNow);
          fx.push(fb.fx);
          pose.show(fb.pose);
          if (fb.callout) show(fb.callout.text, fb.callout.tone, 1400, fb.callout.avoid);
          setStep(i + 1);
          if (s.scene && i === s.moves.length - 1) timers.current.push(setTimeout(() => setScene(true), 1100));
        }, FIRST_MS + i * STEP_MS),
      );
    });
  }

  function stopSequence() {
    seqTimers.current.forEach(clearTimeout);
    seqTimers.current = [];
    setPlayingAll(false);
  }

  function playAll() {
    stopSequence();
    setPlayingAll(true);
    let tt = 0;
    SCENARIOS.forEach((s, i) => {
      seqTimers.current.push(setTimeout(() => play(s), tt));
      tt += scenarioLength(s);
      if (i === SCENARIOS.length - 1) seqTimers.current.push(setTimeout(() => setPlayingAll(false), tt));
    });
  }

  function stop() {
    stopSequence();
    clearAll();
  }

  // Classes de fim de partida (mate e empate), como nas partidas.
  const ended = step === current.moves.length && step > 0;
  const mateEv = ended && chess.isCheckmate() ? detectEvents(chess, moves[moves.length - 1]).find((e) => e.type === 'checkmate') : undefined;
  const squareClass: Partial<Record<Square, string>> = {};
  const pieceClass: Partial<Record<Square, string>> = {};
  if (mateEv && mateEv.type === 'checkmate') {
    squareClass[mateEv.kingSquare] = 'mated';
    squareClass[mateEv.matingSquare] = 'mating';
    pieceClass[mateEv.kingSquare] = mateStyle(demoEquip.mateFx).kingClass;
    pieceClass[mateEv.matingSquare] = 'mating-piece';
  }
  const isDraw = ended && chess.isStalemate();
  const last = moves[moves.length - 1];
  const checkSq = chess.inCheck() && !chess.isCheckmate() ? findKing(chess, chess.turn()) : null;
  const orientation = current.orientation ?? 'w';
  const groups = [...new Set(SCENARIOS.map((s) => s.group))];

  return (
    <div className="showcase">
      <GalleryTabs active="animacoes" />
      <div className="page-head">
        <div>
          <h1>{t('Galeria de animações')}</h1>
          <p className="muted">{t('Veja cada efeito do jogo num tabuleiro de demonstração. Os lances e as detecções são os mesmos das partidas.')}</p>
        </div>
        <div className="row wrap">
          {playingAll ? (
            <button type="button" className="btn" onClick={stop}>
              {t('■ Parar')}
            </button>
          ) : (
            <button type="button" className="btn primary" onClick={playAll}>
              {t('▶ Tocar todas')}
            </button>
          )}
        </div>
      </div>

      {(reducedMotion || !settings.animations) && (
        <div className="notice warn">
          {!settings.animations ? t('As animações estão desligadas') : t('O modo de movimento reduzido está ativo')}{t(', então os efeitos aparecem de forma simplificada.')}
          <button type="button" className="btn small" onClick={() => navigate('/ajustes')}>
            {t('Abrir Ajustes')}
          </button>
        </div>
      )}

      <div className={`game-layout ${isDraw ? 'is-draw' : ''}`}>
        <section className="board-col">
          <div className="showcase-now">
            <span className="pc-theme">{current.group}</span>
            <strong>{current.title}</strong>
            <span className="muted small">{current.description}</span>
          </div>
          <div className="board-wrap">
            <Board
              fen={chess.fen()}
              ids={idsForHistory(current.fen, moves)}
              orientation={orientation}
              movable={null}
              legalMoves={[]}
              lastMove={last ? { from: last.from, to: last.to } : null}
              checkSquare={checkSq}
              onMove={() => {}}
              moveStyle={demoEquip.moveFx}
              boardClass={mateEv && !reducedMotion ? mateStyle(demoEquip.mateFx).boardClass : undefined}
              pieceSet={demoEquip.pieces}
              boardTheme={demoEquip.board}
              showLegal={false}
              showCoords={settings.showCoordinates}
              squareClass={squareClass}
              pieceClass={mergeClasses(pose.classes, pieceClass)}
              label={t('Demonstração: {title}', { title: current.title })}
              overlay={
                <>
                  <FxLayer items={fx.items} orientation={orientation} />
                  <Callout callout={callout} orientation={orientation} />
                </>
              }
            />
            {scene && last && (
              <MateScene piece={current.scene ?? 'q'} winner={last.color} pieceSet={demoEquip.pieces} reduced={reducedMotion} onDone={() => setScene(false)} />
            )}
          </div>
          <div className="controls">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                stopSequence();
                play(current);
              }}
            >
              {t('↻ Repetir “{title}”', { title: current.title })}
            </button>
          </div>
        </section>

        <aside className="side-panel showcase-list">
          {groups.map((g) => (
            <div key={g} className="panel-block">
              <h3>{g}</h3>
              <div className="showcase-items">
                {SCENARIOS.filter((s) => s.group === g).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`showcase-item ${current.id === s.id ? 'on' : ''}`}
                    aria-pressed={current.id === s.id}
                    onClick={() => {
                      stopSequence();
                      play(s);
                    }}
                  >
                    <span aria-hidden="true">▶</span> {s.title}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="panel-block">
            <h3>{t('Sons')}</h3>
            {!settings.sound && <p className="muted small">{t('Os sons estão desligados nos Ajustes.')}</p>}
            <div className="showcase-items">
              {SOUND_ORDER.map((n) => (
                <button key={n} type="button" className="showcase-item" onClick={() => sound.play(n)} disabled={!settings.sound}>
                  <span aria-hidden="true">♪</span> {SOUND_LABELS[n]}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
