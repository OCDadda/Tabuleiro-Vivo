/**
 * Explicação dos lances na revisão: a partir das variantes do Stockfish,
 * descobre o PORQUÊ de um lance ser bom ou ruim — peça pendurada, garfo,
 * mate permitido ou perdido, material deixado na mesa — e o que era melhor.
 * Lógica pura, testada em explain.test.ts.
 */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { COLOR_NAME_PT, PIECE_NAME_PT, PIECE_VALUE, opposite, parseUci } from '../chess/core';
import type { MoveClass } from './classify';
import type { EngineLine, PositionAnalysis } from './engine';

export interface Explanation {
  headline: string;
  text: string;
  tone: 'good' | 'bad' | 'info';
  /** Melhor sequência a partir da posição de antes do lance (UCI). */
  bestLine: string[];
  /** Resposta do adversário depois do lance jogado (UCI): o castigo, num erro. */
  replyLine: string[];
}

export interface ExplainInput {
  fenBefore: string;
  move: Move;
  cls: MoveClass;
  before: PositionAnalysis | null;
  after: PositionAnalysis | null;
  afterState: 'checkmate' | 'draw' | null;
  /** Avaliação (brancas) antes e depois do lance. */
  evalBefore: number;
  evalAfter: number;
  /** Formata um lance em SAN (notação do jogador). */
  fmt?: (san: string) => string;
}

const fem = (p: PieceSymbol) => p === 'r' || p === 'q';
const thePiece = (p: PieceSymbol) => `${fem(p) ? 'a' : 'o'} ${PIECE_NAME_PT[p]}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const side = (c: Color) => `as ${COLOR_NAME_PT[c]}`;

/** Joga uma sequência UCI a partir de uma posição (para no primeiro lance ilegal). */
export function playLine(fen: string, uci: string[], max = 10): Move[] {
  const c = new Chess(fen);
  const out: Move[] = [];
  for (const u of uci.slice(0, max)) {
    try {
      out.push(c.move(parseUci(u)));
    } catch {
      break;
    }
  }
  return out;
}

/** Saldo de material de uma sequência para um lado (peças ganhas e perdidas). */
export function materialSwing(moves: Move[], me: Color) {
  const won: PieceSymbol[] = [];
  const lost: PieceSymbol[] = [];
  let net = 0;
  for (const m of moves) {
    const sign = m.color === me ? 1 : -1;
    if (m.captured) {
      (sign > 0 ? won : lost).push(m.captured);
      net += sign * PIECE_VALUE[m.captured];
    }
    if (m.promotion) net += sign * (PIECE_VALUE[m.promotion] - 1);
  }
  return { won, lost, net };
}

/** "a dama", "uma peça", "a qualidade", "um peão"... */
export function describeGain(won: PieceSymbol[], lost: PieceSymbol[], net: number): string {
  if (net >= 8) return won.includes('q') ? 'a dama' : 'muito material';
  if (net >= 5) return won.includes('r') ? 'uma torre' : 'material importante';
  if (net >= 3) return 'uma peça';
  if (net === 2) return won.includes('r') && lost.some((p) => p === 'n' || p === 'b') ? 'a qualidade' : 'dois peões';
  return 'um peão';
}

/** Peças valiosas (ou o rei) do adversário atacadas pela peça em `sq`. */
export function forkTargets(chess: Chess, sq: Square): Square[] {
  const piece = chess.get(sq);
  if (!piece) return [];
  const them = opposite(piece.color);
  const out: Square[] = [];
  for (const row of chess.board())
    for (const t of row) {
      if (!t || t.color !== them) continue;
      const big = t.type === 'k' || PIECE_VALUE[t.type] > PIECE_VALUE[piece.type] || (PIECE_VALUE[t.type] >= 3 && chess.attackers(t.square, them).length === 0);
      if (big && chess.attackers(t.square, piece.color).includes(sq)) out.push(t.square);
    }
  // O rei primeiro, depois as peças mais valiosas.
  return out.sort((a, b) => PIECE_VALUE[chess.get(b)!.type] - PIECE_VALUE[chess.get(a)!.type]);
}

/** Tudo o que a peça em `sq` ameaça de verdade: alvos de garfo e peças sem defesa (até peões). */
export function threatTargets(chess: Chess, sq: Square): Square[] {
  const piece = chess.get(sq);
  if (!piece) return [];
  const them = opposite(piece.color);
  const out = new Set(forkTargets(chess, sq));
  for (const row of chess.board())
    for (const t of row)
      if (t && t.color === them && t.type !== 'k' && chess.attackers(t.square, them).length === 0 && chess.attackers(t.square, piece.color).includes(sq)) out.add(t.square);
  return [...out].sort((a, b) => PIECE_VALUE[chess.get(b)!.type] - PIECE_VALUE[chess.get(a)!.type]);
}

/**
 * Até onde a sequência vai para o adversário fechar o ganho: o trecho mais
 * curto cujo saldo já é o saldo final (trocas no meio não contam).
 */
function lossPrefix(moves: Move[], me: Color): Move[] {
  const nets: number[] = [];
  let net = 0;
  for (const m of moves) {
    const sign = m.color === me ? 1 : -1;
    if (m.captured) net += sign * PIECE_VALUE[m.captured];
    if (m.promotion) net += sign * (PIECE_VALUE[m.promotion] - 1);
    nets.push(net);
  }
  return net < 0 ? moves.slice(0, nets.findIndex((n) => n <= net) + 1) : [];
}

function forkText(chess: Chess, sq: Square, targets: Square[]): string {
  const names = targets.map((t) => `${thePiece(chess.get(t)!.type)} em ${t}`);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0];
  return `${cap(thePiece(chess.get(sq)!.type))} ataca ${list} ao mesmo tempo`;
}

const mateIn = (l: EngineLine | undefined) => (l?.mate ?? 0);

function sanLine(fen: string, uci: string[], fmt: (s: string) => string, max = 4) {
  return playLine(fen, uci, max)
    .map((m) => fmt(m.san))
    .join(' ');
}

function evalText(cp: number): string {
  if (Math.abs(cp) >= 9000) return cp > 0 ? 'mate para as Brancas' : 'mate para as Pretas';
  const v = Math.abs(cp) / 100;
  const s = v.toFixed(1).replace('.', ',');
  if (v < 0.4) return 'igualdade';
  return `${cp > 0 ? '+' : '−'}${s}`;
}

export function explainMove(input: ExplainInput): Explanation {
  const { fenBefore, move, cls, before, after, afterState } = input;
  const fmt = input.fmt ?? ((s: string) => s);
  const me = move.color;
  const them = opposite(me);
  const best = before?.lines[0];
  const bestLine = best ? (best.pv?.length ? best.pv : [best.move]) : [];
  const isBest = !!best && best.move === move.lan;
  const reply = after?.lines[0];
  const replyLine = reply ? (reply.pv?.length ? reply.pv : [reply.move]) : [];

  const posAfter = new Chess(fenBefore);
  posAfter.move(move);
  const fenAfter = posAfter.fen();
  const bestMoves = playLine(fenBefore, bestLine, 8);
  const bestSan = !isBest && bestMoves[0] ? fmt(bestMoves[0].san) : null;
  const replyMoves = playLine(fenAfter, replyLine, 8);
  const r1 = replyMoves[0];
  const what = thePiece(move.piece);

  // ---------- Fim de jogo ----------
  if (afterState === 'checkmate')
    return { headline: 'Xeque-mate!', text: `${cap(what)} em ${move.to} dá o mate. Fim de jogo: vitória d${side(me)}.`, tone: 'good', bestLine: [], replyLine: [] };
  if (afterState === 'draw') return { headline: 'Empate', text: 'Esse lance encerra a partida empatada.', tone: 'info', bestLine, replyLine: [] };

  const forkNow = forkTargets(posAfter, move.to);
  const gainNow = move.captured ? materialSwing([move, ...replyMoves.slice(0, 3)], me) : null;

  // ---------- Lances bons ----------
  if (cls === 'brilliant' || cls === 'great' || cls === 'best' || cls === 'excellent' || cls === 'good') {
    const tone = 'good' as const;
    let text = '';
    const mateFor = -mateIn(reply); // mate a favor de quem jogou (o motor fala pelo adversário)
    if (cls === 'brilliant') {
      text = `Você entrega ${what} em ${move.to}, mas a compensação vale a pena: se ${side(them)} aceitarem, a posição d${side(me)} fica ainda melhor.`;
      if (mateFor > 0) text += ` O caminho leva a um mate em ${mateFor}.`;
      return { headline: 'Sacrifício brilhante!', text, tone, bestLine, replyLine };
    }
    if (mateFor > 0) text = `Agora há mate forçado em ${mateFor}${mateFor > 1 ? ' lances' : ''}.`;
    else if (forkNow.length >= 2) text = `Garfo! ${forkText(posAfter, move.to, forkNow)}.`;
    else if (gainNow && gainNow.net >= 1) text = `Captura certeira: ganha ${describeGain(gainNow.won, gainNow.lost, gainNow.net)}.`;
    else if (move.flags.includes('k') || move.flags.includes('q')) text = 'Roque: o rei vai para um lugar seguro e a torre entra no jogo.';
    else if (posAfter.inCheck()) text = `Xeque, e com a iniciativa nas mãos d${side(me)}.`;
    else if (move.captured) text = `Recaptura ${thePiece(move.captured)} e mantém o equilíbrio de material.`;
    if (cls === 'great') {
      const keep = input.evalAfter * (me === 'w' ? 1 : -1) >= 150 ? 'mantinha a vantagem' : input.evalAfter * (me === 'w' ? 1 : -1) >= -150 ? 'segurava a posição' : 'evitava o pior';
      return { headline: 'O único lance bom!', text: `Era o único lance que ${keep}: as outras opções perdiam bem mais. ${text}`.trim(), tone, bestLine, replyLine };
    }
    if (cls === 'best') return { headline: 'Melhor lance', text: text || 'Exatamente o lance que o motor escolheria.', tone, bestLine, replyLine };
    if (cls === 'excellent') return { headline: 'Excelente', text: text || `Quase tão bom quanto o melhor${bestSan ? ` (${bestSan})` : ''}.`, tone, bestLine, replyLine };
    return { headline: 'Bom lance', text: `${text ? `${text} ` : ''}${bestSan ? `${bestSan} era um pouco mais preciso.` : 'Um lance razoável.'}`, tone, bestLine, replyLine };
  }

  // ---------- Lances ruins ----------
  const parts: string[] = [];
  let headline = cls === 'blunder' ? 'Capivarada' : cls === 'mistake' ? 'Erro' : 'Imprecisão';
  const mateAgainst = mateIn(reply);
  const missedMate = mateIn(best);

  if (mateAgainst > 0) {
    headline = 'Deixou um mate';
    parts.push(`Depois desse lance, ${side(them)} têm mate em ${mateAgainst}: ${sanLine(fenAfter, replyLine, fmt, Math.min(2 * mateAgainst - 1, 5))}.`);
  } else if (r1) {
    const lossLine = lossPrefix(replyMoves, me);
    const lossSan = lossLine.slice(0, 5).map((m) => fmt(m.san)).join(' ');
    const lost = materialSwing(lossLine, me);
    const gainTxt = describeGain(lost.lost, lost.won, -lost.net);
    const afterR1 = new Chess(r1.after);
    const threats = r1.captured ? [] : threatTargets(afterR1, r1.to).filter((t) => afterR1.get(t)!.type !== 'k' || afterR1.inCheck());
    if (r1.captured && r1.to === move.to && lost.net <= -2) {
      headline = `${cap(PIECE_NAME_PT[move.piece])} pendurad${fem(move.piece) ? 'a' : 'o'}`;
      parts.push(`${cap(what)} em ${move.to} fica sem defesa suficiente: depois de ${lossSan}, ${side(them)} ganham ${gainTxt}.`);
    } else if (threats.length >= 2 && (lost.net <= -1 || cls !== 'inaccuracy')) {
      const fork = forkTargets(afterR1, r1.to).length >= 2;
      headline = fork ? 'Permite um garfo' : 'Permite um ataque duplo';
      parts.push(`${cap(side(them))} respondem ${fmt(r1.san)}: ${forkText(afterR1, r1.to, threats).replace(/^./, (c) => c.toLowerCase())}, e não dá para salvar tudo.`);
    } else if (r1.captured && lost.net <= -2) {
      headline = 'Perde material';
      parts.push(`Esse lance deixa ${thePiece(r1.captured)} em ${r1.to} desprotegid${fem(r1.captured) ? 'a' : 'o'}: depois de ${lossSan}, ${side(them)} ganham ${gainTxt}.`);
    } else if (lost.net <= -2) {
      headline = 'Perde material';
      parts.push(`Depois de ${lossSan}, ${side(them)} ganham ${gainTxt}.`);
    }
  }

  // O que se perdeu: o melhor lance.
  if (bestSan && bestMoves[0]) {
    const b1 = bestMoves[0];
    const bestSwing = materialSwing(bestMoves, me);
    const bestFork = forkTargets(new Chess(b1.after), b1.to);
    if (missedMate > 0 && mateAgainst <= 0) {
      if (!parts.length) headline = 'Perdeu o mate';
      parts.push(`Havia mate em ${missedMate}${missedMate > 1 ? ' lances' : ''} começando com ${bestSan}: ${sanLine(fenBefore, bestLine, fmt, Math.min(2 * missedMate - 1, 5))}.`);
    } else if (bestFork.length >= 2 && bestSwing.net >= 2) {
      if (!parts.length) headline = 'Perdeu um garfo';
      parts.push(`Melhor era ${bestSan}, um garfo: ${forkText(new Chess(b1.after), b1.to, bestFork).replace(/^./, (c) => c.toLowerCase())}.`);
    } else if (bestSwing.net >= 2) {
      if (!parts.length) headline = 'Deixou passar';
      parts.push(`${bestSan} ganhava ${describeGain(bestSwing.won, bestSwing.lost, bestSwing.net)}: ${sanLine(fenBefore, bestLine, fmt, 3)}.`);
    } else {
      const rest = bestMoves.slice(1, 3).map((m) => fmt(m.san));
      parts.push(`Melhor era ${bestSan}${rest.length ? `, seguido de ${rest.join(' ')}` : ''}.`);
    }
  }

  if (parts.length < 2) parts.push(`A avaliação foi de ${evalText(input.evalBefore)} para ${evalText(input.evalAfter)}.`);
  return { headline, text: parts.join(' '), tone: 'bad', bestLine, replyLine };
}
