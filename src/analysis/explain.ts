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

import { getLang, t } from '../i18n';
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
/** "o cavalo" / "the knight" / "el caballo" (os nomes já vêm traduzidos). */
const thePiece = (p: PieceSymbol) => {
  const l = getLang();
  const name = PIECE_NAME_PT[p].toLowerCase();
  if (l === 'en') return `the ${name}`;
  if (l === 'es') return `${fem(p) ? 'la' : 'el'} ${name}`;
  return `${fem(p) ? 'a' : 'o'} ${name}`;
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "as Brancas" / "White" / "las blancas". */
const side = (c: Color) => {
  const l = getLang();
  if (l === 'en') return COLOR_NAME_PT[c];
  if (l === 'es') return `las ${COLOR_NAME_PT[c].toLowerCase()}`;
  return `as ${COLOR_NAME_PT[c]}`;
};
/** "das Brancas" / "White" / "de las blancas". */
const ofSide = (c: Color) => {
  const l = getLang();
  if (l === 'en') return COLOR_NAME_PT[c];
  if (l === 'es') return `de las ${COLOR_NAME_PT[c].toLowerCase()}`;
  return `das ${COLOR_NAME_PT[c]}`;
};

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
  if (net >= 8) return won.includes('q') ? t('a dama') : t('muito material');
  if (net >= 5) return won.includes('r') ? t('uma torre') : t('material importante');
  if (net >= 3) return t('uma peça');
  if (net === 2) return won.includes('r') && lost.some((p) => p === 'n' || p === 'b') ? t('a qualidade') : t('dois peões');
  return t('um peão');
}

/** Peças valiosas (ou o rei) do adversário atacadas pela peça em `sq`. */
export function forkTargets(chess: Chess, sq: Square): Square[] {
  const piece = chess.get(sq);
  if (!piece) return [];
  const them = opposite(piece.color);
  const out: Square[] = [];
  for (const row of chess.board())
    for (const tt of row) {
      if (!tt || tt.color !== them) continue;
      const big = tt.type === 'k' || PIECE_VALUE[tt.type] > PIECE_VALUE[piece.type] || (PIECE_VALUE[tt.type] >= 3 && chess.attackers(tt.square, them).length === 0);
      if (big && chess.attackers(tt.square, piece.color).includes(sq)) out.push(tt.square);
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
    for (const tt of row)
      if (tt && tt.color === them && tt.type !== 'k' && chess.attackers(tt.square, them).length === 0 && chess.attackers(tt.square, piece.color).includes(sq)) out.add(tt.square);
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
  const names = targets.map((tt) => t('{piece} em {sq}', { piece: thePiece(chess.get(tt)!.type), sq: tt }));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('e')} ${names[names.length - 1]}` : names[0];
  return t('{cap} ataca {list} ao mesmo tempo', { cap: cap(thePiece(chess.get(sq)!.type)), list: list });
}

const mateIn = (l: EngineLine | undefined) => (l?.mate ?? 0);

function sanLine(fen: string, uci: string[], fmt: (s: string) => string, max = 4) {
  return playLine(fen, uci, max)
    .map((m) => fmt(m.san))
    .join(' ');
}

function evalText(cp: number): string {
  if (Math.abs(cp) >= 9000) return cp > 0 ? t('mate para as Brancas') : t('mate para as Pretas');
  const v = Math.abs(cp) / 100;
  const s = getLang() === 'en' ? v.toFixed(1) : v.toFixed(1).replace('.', ',');
  if (v < 0.4) return t('igualdade');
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
    return { headline: t('Xeque-mate!'), text: t('{cap} em {to} dá o mate. Fim de jogo: vitória {side}.', { cap: cap(what), to: move.to, side: ofSide(me) }), tone: 'good', bestLine: [], replyLine: [] };
  if (afterState === 'draw') return { headline: t('Empate'), text: t('Esse lance encerra a partida empatada.'), tone: 'info', bestLine, replyLine: [] };

  const forkNow = forkTargets(posAfter, move.to);
  const gainNow = move.captured ? materialSwing([move, ...replyMoves.slice(0, 3)], me) : null;

  // ---------- Lances bons ----------
  if (cls === 'brilliant' || cls === 'great' || cls === 'best' || cls === 'excellent' || cls === 'good') {
    const tone = 'good' as const;
    let text = '';
    const mateFor = -mateIn(reply); // mate a favor de quem jogou (o motor fala pelo adversário)
    if (cls === 'brilliant') {
      text = t('Você entrega {what} em {to}, mas a compensação vale a pena: se {side} aceitarem, a posição {side2} fica ainda melhor.', { what: what, to: move.to, side: side(them), side2: ofSide(me) });
      if (mateFor > 0) text += t(' O caminho leva a um mate em {mateFor}.', { mateFor: mateFor });
      return { headline: t('Sacrifício brilhante!'), text, tone, bestLine, replyLine };
    }
    if (mateFor > 0) text = t('Agora há mate forçado em {mateFor}{v}.', { mateFor: mateFor, v: mateFor > 1 ? t(' lances') : '' });
    else if (forkNow.length >= 2) text = t('Garfo! {forkText}.', { forkText: forkText(posAfter, move.to, forkNow) });
    else if (gainNow && gainNow.net >= 1) text = t('Captura certeira: ganha {describeGain}.', { describeGain: describeGain(gainNow.won, gainNow.lost, gainNow.net) });
    else if (move.flags.includes('k') || move.flags.includes('q')) text = t('Roque: o rei vai para um lugar seguro e a torre entra no jogo.');
    else if (posAfter.inCheck()) text = t('Xeque, e com a iniciativa nas mãos {side}.', { side: ofSide(me) });
    else if (move.captured) text = t('Recaptura {thePiece} e mantém o equilíbrio de material.', { thePiece: thePiece(move.captured) });
    if (cls === 'great') {
      const keep = input.evalAfter * (me === 'w' ? 1 : -1) >= 150 ? t('mantinha a vantagem') : input.evalAfter * (me === 'w' ? 1 : -1) >= -150 ? t('segurava a posição') : t('evitava o pior');
      return { headline: t('O único lance bom!'), text: t('Era o único lance que {keep}: as outras opções perdiam bem mais. {text}', { keep: keep, text: text }).trim(), tone, bestLine, replyLine };
    }
    if (cls === 'best') return { headline: t('Melhor lance'), text: text || t('Exatamente o lance que o motor escolheria.'), tone, bestLine, replyLine };
    if (cls === 'excellent') return { headline: t('Excelente'), text: text || t('Quase tão bom quanto o melhor{v}.', { v: bestSan ? ` (${bestSan})` : '' }), tone, bestLine, replyLine };
    return { headline: t('Bom lance'), text: `${text ? `${text} ` : ''}${bestSan ? t('{bestSan} era um pouco mais preciso.', { bestSan: bestSan }) : t('Um lance razoável.')}`, tone, bestLine, replyLine };
  }

  // ---------- Lances ruins ----------
  const parts: string[] = [];
  let headline = cls === 'blunder' ? t('Capivarada') : cls === 'mistake' ? t('Erro') : t('Imprecisão');
  const mateAgainst = mateIn(reply);
  const missedMate = mateIn(best);

  if (mateAgainst > 0) {
    headline = t('Deixou um mate');
    parts.push(t('Depois desse lance, {side} têm mate em {mateAgainst}: {sanLine}.', { side: side(them), mateAgainst: mateAgainst, sanLine: sanLine(fenAfter, replyLine, fmt, Math.min(2 * mateAgainst - 1, 5)) }));
  } else if (r1) {
    const lossLine = lossPrefix(replyMoves, me);
    const lossSan = lossLine.slice(0, 5).map((m) => fmt(m.san)).join(' ');
    const lost = materialSwing(lossLine, me);
    const gainTxt = describeGain(lost.lost, lost.won, -lost.net);
    const afterR1 = new Chess(r1.after);
    const threats = r1.captured ? [] : threatTargets(afterR1, r1.to).filter((tt) => afterR1.get(tt)!.type !== 'k' || afterR1.inCheck());
    if (r1.captured && r1.to === move.to && lost.net <= -2) {
      headline = t(fem(move.piece) ? '{piece} pendurada' : '{piece} pendurado', { piece: cap(PIECE_NAME_PT[move.piece]) });
      parts.push(t('{cap} em {to} fica sem defesa suficiente: depois de {lossSan}, {side} ganham {gainTxt}.', { cap: cap(what), to: move.to, lossSan: lossSan, side: side(them), gainTxt: gainTxt }));
    } else if (threats.length >= 2 && (lost.net <= -1 || cls !== 'inaccuracy')) {
      const fork = forkTargets(afterR1, r1.to).length >= 2;
      headline = fork ? t('Permite um garfo') : t('Permite um ataque duplo');
      parts.push(t('{cap} respondem {fmt}: {replace}, e não dá para salvar tudo.', { cap: cap(side(them)), fmt: fmt(r1.san), replace: forkText(afterR1, r1.to, threats).replace(/^./, (c) => c.toLowerCase()) }));
    } else if (r1.captured && lost.net <= -2) {
      headline = t('Perde material');
      parts.push(t(fem(r1.captured) ? 'Esse lance deixa {thePiece} em {to} desprotegida: depois de {lossSan}, {side} ganham {gainTxt}.' : 'Esse lance deixa {thePiece} em {to} desprotegido: depois de {lossSan}, {side} ganham {gainTxt}.', { thePiece: thePiece(r1.captured), to: r1.to, lossSan: lossSan, side: side(them), gainTxt: gainTxt }));
    } else if (lost.net <= -2) {
      headline = t('Perde material');
      parts.push(t('Depois de {lossSan}, {side} ganham {gainTxt}.', { lossSan: lossSan, side: side(them), gainTxt: gainTxt }));
    }
  }

  // O que se perdeu: o melhor lance.
  if (bestSan && bestMoves[0]) {
    const b1 = bestMoves[0];
    const bestSwing = materialSwing(bestMoves, me);
    const bestFork = forkTargets(new Chess(b1.after), b1.to);
    if (missedMate > 0 && mateAgainst <= 0) {
      if (!parts.length) headline = t('Perdeu o mate');
      parts.push(t('Havia mate em {missedMate}{v} começando com {bestSan}: {sanLine}.', { missedMate: missedMate, v: missedMate > 1 ? t(' lances') : '', bestSan: bestSan, sanLine: sanLine(fenBefore, bestLine, fmt, Math.min(2 * missedMate - 1, 5)) }));
    } else if (bestFork.length >= 2 && bestSwing.net >= 2) {
      if (!parts.length) headline = t('Perdeu um garfo');
      parts.push(t('Melhor era {bestSan}, um garfo: {replace}.', { bestSan: bestSan, replace: forkText(new Chess(b1.after), b1.to, bestFork).replace(/^./, (c) => c.toLowerCase()) }));
    } else if (bestSwing.net >= 2) {
      if (!parts.length) headline = t('Deixou passar');
      parts.push(t('{bestSan} ganhava {describeGain}: {sanLine}.', { bestSan: bestSan, describeGain: describeGain(bestSwing.won, bestSwing.lost, bestSwing.net), sanLine: sanLine(fenBefore, bestLine, fmt, 3) }));
    } else {
      const rest = bestMoves.slice(1, 3).map((m) => fmt(m.san));
      parts.push(t('Melhor era {bestSan}{v}.', { bestSan: bestSan, v: rest.length ? t(', seguido de {rest}', { rest: rest.join(' ') }) : '' }));
    }
  }

  if (parts.length < 2) parts.push(t('A avaliação foi de {evalText} para {evalText2}.', { evalText: evalText(input.evalBefore), evalText2: evalText(input.evalAfter) }));
  return { headline, text: parts.join(' '), tone: 'bad', bestLine, replyLine };
}
