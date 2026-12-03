/** Traduz os eventos reais de um lance em efeitos visuais, rótulos e sons. */
import type { Move, Square } from 'chess.js';
import { WEAPONS } from './components/Weapons';
import { mateStyle } from './components/MateFx';
import type { TacticalEvent } from '../chess/tactics';
import { END_REASON_PT, PIECE_NAME_PT } from '../chess/core';
import type { FxItem } from './components/Fx';
import { sound } from '../audio/sound';
import type { Settings } from '../state/types';
import { getItem, type ItemKind } from '../shared/catalog';

import { t } from '../i18n';
export interface Pose {
  king: Square;
  attackers: Square[];
  mate: boolean;
}

const WEAPON_LINE: Partial<Record<string, string>> = {
  b: 'O bispo está na mira.',
  n: 'O cavalo aponta a lança.',
  q: 'A dama ergue a espada.',
  r: 'A torre prepara o canhão.',
  p: 'O peão avança com a lança.',
};

const PROMO_PT: Record<string, string> = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' };

export function feedbackFor(
  move: Move,
  events: TacticalEvent[],
  settings: Settings,
  equipped: Pick<Record<ItemKind, string>, 'pieces' | 'moveFx' | 'captureFx' | 'forkFx' | 'mateFx'>,
  /** Conjunto de peças de quem foi capturado (online: pode ser outro). */
  capturedSet?: string,
): { fx: FxItem[]; callout: { text: string; tone: string; avoid: Square[] } | null; pose: Pose | null } {
  const fx: FxItem[] = [];
  let callout: { text: string; tone: string; avoid?: Square[] } | null = null;
  const has = <T extends TacticalEvent['type']>(tt: T) => events.find((e) => e.type === tt) as Extract<TacticalEvent, { type: T }> | undefined;

  const mate = has('checkmate');
  const check = has('check');
  const fork = has('fork');
  const castle = has('castle');
  const promo = has('promotion');
  const capture = has('capture');
  const draw = has('draw');

  // Som: um por lance, o mais importante.
  sound.play(mate ? 'mate' : draw ? 'draw' : check ? 'check' : promo ? 'promote' : castle ? 'castle' : capture ? 'capture' : 'move');
  // Por cima: o garfo ganha um sinal próprio, e efeitos de pacote tocam o som do pacote.
  const showFork = !!fork && settings.tacticalFx && !mate;
  if (showFork) sound.play('fork');
  const packOf = (id: string) => getItem(id)?.bundle;
  const packEv = mate ? (['mate', equipped.mateFx] as const) : showFork ? (['fork', equipped.forkFx] as const) : capture ? (['capture', equipped.captureFx] as const) : (['move', equipped.moveFx] as const);
  const bundle = packOf(packEv[1]);
  if (bundle) sound.playPack(bundle, packEv[0], packEv[0] === 'move' ? 0.03 : 0.06);

  if (equipped.moveFx === 'move.rastro') fx.push({ kind: 'trail', from: move.from, to: move.to });
  else if (equipped.moveFx !== 'move.deslize')
    fx.push({ kind: 'moveFx', variant: equipped.moveFx, from: move.from, to: move.to, piece: move.promotion ?? move.piece, color: move.color, set: equipped.pieces });
  if (capture) {
    // No en passant, o peão capturado estava ao lado, não na casa de destino.
    const ghostSquare = capture.enPassant ? (`${move.to[0]}${move.from[1]}` as Square) : capture.square;
    fx.push({
      kind: 'capture',
      square: ghostSquare,
      variant: equipped.captureFx,
      piece: capture.captured,
      color: move.color === 'w' ? 'b' : 'w',
      from: move.from,
      set: capturedSet ?? equipped.pieces,
    });
  }
  if (castle) {
    fx.push({ kind: 'castle', kingFrom: castle.kingFrom, kingTo: castle.kingTo, rookFrom: castle.rookFrom, rookTo: castle.rookTo });
    callout = { text: castle.side === 'k' ? t('Roque pequeno') : t('Roque grande'), tone: 'info' };
  }
  if (promo) {
    fx.push({ kind: 'promotion', square: promo.square });
    callout = { text: t('Promoção: {v}', { v: t(PROMO_PT[promo.piece]) }), tone: 'gold' };
  }
  if (showFork) {
    fx.push({ kind: 'fork', attacker: fork.attacker, targets: fork.targets, variant: equipped.forkFx });
    callout = { text: t('Garfo! O {v} ataca {length} peças', { v: PIECE_NAME_PT[fork.piece], length: fork.targets.length }), tone: 'gold' };
  } else if (check) {
    callout = { text: t('Xeque!'), tone: 'danger' };
  }
  if (mate) {
    fx.push({ kind: 'mateRing', square: mate.matingSquare });
    if (mateStyle(equipped.mateFx).fxMs)
      fx.push({ kind: 'mateFx', variant: equipped.mateFx, king: mate.kingSquare, mating: mate.matingSquare, winner: mate.winner });
    callout = null; // o encerramento tem a sua própria apresentação
  }
  if (draw) callout = { text: t('Empate — {v}', { v: END_REASON_PT[draw.reason] }), tone: 'info' };

  // Poses de ameaça: quem dá xeque (ou mate) saca a arma e mira no rei.
  let pose: Pose | null = null;
  if (settings.threatFx && (check || mate)) {
    const king = (check?.kingSquare ?? mate?.kingSquare)!;
    const attackers = check ? check.checkers : [{ square: mate!.matingSquare, piece: mate!.matingPiece }];
    for (const a of attackers) fx.push({ kind: 'threat', attacker: a.square, king, piece: a.piece, mate: !!mate });
    pose = { king, attackers: attackers.map((a) => a.square), mate: !!mate };
    if (check && attackers.length === 1 && !fork) {
      const w = WEAPONS[attackers[0].piece];
      if (w) callout = { text: t('Xeque! {v}', { v: t(t(WEAPON_LINE[attackers[0].piece]) ?? '') }).trim(), tone: 'danger' };
    }
  }

  // Casas que o rótulo não deve cobrir.
  const avoid: Square[] = [move.from, move.to];
  if (check) avoid.push(check.kingSquare, ...check.attackers);
  if (fork) avoid.push(...fork.targets);
  return { fx, callout: callout ? { ...callout, avoid } : null, pose };
}
