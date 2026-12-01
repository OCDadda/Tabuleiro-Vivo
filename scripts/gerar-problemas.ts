/**
 * Gera problemas táticos a partir de partidas que o Stockfish joga contra si
 * mesmo, com um pouco de acaso para que os dois lados errem (é assim que as
 * táticas aparecem). Um problema só entra quando o lance certo é claramente o
 * único bom (o segundo melhor fica 2 peões ou mais atrás), ou quando há mate.
 *
 *   npx tsx scripts/gerar-problemas.ts --partidas 200 --seed 7 --saida src/shared/puzzleBank.json
 *
 * Os problemas saem com tema, dificuldade, objetivo, dica e explicação em
 * português; o teste src/chess/puzzleBank.test.ts confere cada solução.
 */
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { Chess, type Move, type PieceSymbol, type Color, type Square } from 'chess.js';
import { Engine, scoreOf } from './stockfish-node.mjs';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Engine = any;
import { detectEvents } from '../src/chess/tactics';
import { hasForcedMate } from '../src/chess/puzzle';
import type { Puzzle, PuzzleTheme } from '../src/shared/puzzles';

const args = Object.fromEntries(
  process.argv.slice(2).reduce<string[][]>((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const GAMES = Number(args.partidas ?? 50);
const OUT = args.saida ?? 'src/shared/puzzleBank.json';
let seed = Number(args.seed ?? 1) || 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const ART: Record<PieceSymbol, string> = { p: 'o', n: 'o', b: 'o', r: 'a', q: 'a', k: 'o' };
const COR: Record<Color, string> = { w: 'Brancas', b: 'Pretas' };

const uci = (m: Move) => m.from + m.to + (m.promotion ?? '');
const toMove = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] as PieceSymbol | undefined });

function material(c: Chess, color: Color) {
  let s = 0;
  for (const row of c.board()) for (const p of row) if (p && p.type !== 'k') s += (p.color === color ? 1 : -1) * VALUE[p.type];
  return s;
}

const DIRS: Record<string, [number, number][]> = {
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
};
DIRS.q = [...DIRS.r, ...DIRS.b];
const sq = (f: number, r: number) => (String.fromCharCode(97 + f) + (r + 1)) as Square;

/** O lance alinha uma peça de longo alcance com duas peças inimigas: cravada (a de trás vale mais) ou espeto. */
function lineTactic(after: Chess, m: Move): 'pin' | 'skewer' | null {
  const dirs = DIRS[m.piece];
  if (!dirs) return null;
  const f0 = m.to.charCodeAt(0) - 97;
  const r0 = Number(m.to[1]) - 1;
  for (const [df, dr] of dirs) {
    const seen: { type: PieceSymbol; color: Color }[] = [];
    for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 0 && r < 8 && seen.length < 2; f += df, r += dr) {
      const p = after.get(sq(f, r));
      if (p) seen.push(p);
    }
    if (seen.length < 2 || seen[0].color === m.color || seen[1].color === m.color) continue;
    const [a, b] = seen;
    if (VALUE[b.type] > VALUE[a.type] && VALUE[b.type] >= 5 && VALUE[a.type] < VALUE[m.piece] + 3) return 'pin';
    if (VALUE[a.type] >= 9 && VALUE[b.type] >= 3 && VALUE[a.type] > VALUE[b.type]) return 'skewer';
  }
  return null;
}

/** Outra peça do jogador passou a atacar o rei ou uma peça de 5+ por causa do lance (linha aberta). */
function discovered(before: Chess, after: Chess, m: Move): boolean {
  const them = m.color === 'w' ? 'b' : 'w';
  for (const row of after.board()) {
    for (const p of row) {
      if (!p || p.color !== them || VALUE[p.type] < 5) continue;
      const attackers = after.attackers(p.square, m.color).filter((s) => s !== m.to);
      const was = new Set(before.attackers(p.square, m.color));
      if (attackers.some((s) => !was.has(s) && 'brq'.includes(after.get(s)!.type))) return true;
    }
  }
  return false;
}

interface Built {
  theme: PuzzleTheme;
  solution: string[];
  mateIn?: number;
  mateMoves?: number;
  difficulty: 1 | 2 | 3 | 4;
  keyPiece?: PieceSymbol;
  alternatives?: Record<number, string[]>;
}

function sanLine(fen: string, line: string[]) {
  const c = new Chess(fen);
  return line.map((u) => `«${toMove(c, u).san}»`);
}

function texts(fen: string, b: Built, id: string): Pick<Puzzle, 'title' | 'goal' | 'hint' | 'explanation'> {
  const color = new Chess(fen).turn();
  const cor = COR[color];
  const san = sanLine(fen, b.solution);
  const k = b.keyPiece;
  const pc = k ? `${ART[k]} ${NAME[k]}` : 'uma peça';
  const seq = san.length > 1 ? `A sequência é ${san.join(', ')}.` : `O lance é ${san[0]}.`;
  const n = b.mateIn ?? b.mateMoves;
  const variants = (xs: string[]) => xs[(id.charCodeAt(id.length - 1) + id.length) % xs.length];
  switch (b.theme) {
    case 'mate':
      return {
        title: n === 1 ? variants(['Mate em 1', 'Golpe final', 'Sem saída']) : n === 2 ? variants(['Mate em 2', 'Dois lances para o fim', 'Rede de mate']) : variants(['Mate em 3', 'Ataque ao rei', 'Caçada ao rei']),
        goal: `${cor} jogam e dão xeque-mate em ${n}.`,
        hint: n === 1 ? 'Procure um xeque que não deixe nenhuma casa de fuga ao rei.' : 'Comece pelos xeques: eles tiram as opções do adversário.',
        explanation: `${seq} O rei não tem como escapar.`,
      };
    case 'fork':
      return {
        title: `Garfo de ${NAME[k ?? 'n']}`,
        goal: `${cor} jogam e ganham material.`,
        hint: `Procure uma casa de onde ${pc} ataque duas peças ao mesmo tempo.`,
        explanation: `${seq} ${pc[0].toUpperCase() + pc.slice(1)} ataca duas peças de uma vez, e o adversário só consegue salvar uma.`,
      };
    case 'pin':
      return {
        title: `Cravada com ${NAME[k ?? 'b']}`,
        goal: `${cor} jogam e ganham material.`,
        hint: 'Uma peça inimiga está na frente de outra mais valiosa, na mesma linha.',
        explanation: `${seq} A peça cravada não pode sair sem expor a que está atrás dela.`,
      };
    case 'skewer':
      return {
        title: `Espeto com ${NAME[k ?? 'b']}`,
        goal: `${cor} jogam e ganham material.`,
        hint: 'Ataque a peça mais valiosa: quando ela sair da linha, a de trás fica exposta.',
        explanation: `${seq} A peça da frente precisa fugir, e a que estava atrás dela cai.`,
      };
    case 'discovered':
      return {
        title: variants(['Ataque descoberto', 'Linha aberta', 'A peça escondida']),
        goal: `${cor} jogam e ganham material.`,
        hint: 'Mexa uma peça para abrir a linha de outra que está atrás dela.',
        explanation: `${seq} Ao sair da frente, a peça revela o ataque de outra, e o adversário não dá conta das duas ameaças.`,
      };
    case 'promotion':
      return {
        title: variants(['Rumo à promoção', 'O peão vira dama', 'Última fileira']),
        goal: `${cor} jogam e ganham.`,
        hint: 'Um peão está perto da última fileira. O que impede ele de chegar lá?',
        explanation: `${seq} O peão chega à última fileira e vira uma peça nova.`,
      };
    default:
      return {
        title: variants(['Ganhe material', 'Peça mal defendida', 'Aproveite o descuido']),
        goal: `${cor} jogam e ganham material.`,
        hint: 'Alguma peça inimiga está mal defendida ou pode ser atacada com ganho.',
        explanation: `${seq} O adversário não consegue defender tudo e perde material.`,
      };
  }
}

const STATS: Record<string, number> = {};
/** Analisa a posição (lado a jogar = quem resolve) e monta o problema, se houver um. */
async function buildPuzzle(sf: Engine, fen: string, prevBest: number | null): Promise<Built | null> {
  const deep = await sf.analyse(fen, { depth: 13, multipv: 3 });
  if (!deep.length) return null;
  const s1 = scoreOf(deep[0]);
  const s2 = deep[1] ? scoreOf(deep[1]) : -100000;
  const opponentWasOk = prevBest === null || prevBest > -150;
  if (process.env.DEBUG) STATS[s1 < 200 ? 'fraco' : s2 > s1 - 200 ? 'semGap' : !opponentWasOk ? 'jaPerdido' : deep[0].mate ? 'mate' : 'ok'] = (STATS[s1 < 200 ? 'fraco' : s2 > s1 - 200 ? 'semGap' : !opponentWasOk ? 'jaPerdido' : deep[0].mate ? 'mate' : 'ok'] ?? 0) + 1;
  if (deep[0].mate !== null && deep[0].mate > 0 && deep[0].mate <= 3 && (prevBest === null || prevBest > -1500)) {
    const n = deep[0].mate;
    const line = deep[0].pv.slice(0, 2 * n - 1);
    const t = new Chess(fen);
    try {
      for (const u of line) toMove(t, u);
    } catch {
      return null;
    }
    if (!t.isCheckmate()) return null;
    if (n <= 2 && hasForcedMate(new Chess(fen), n)) return { theme: 'mate', solution: line, mateIn: n, difficulty: n === 1 ? 1 : 2 };
    if (n === 3 && (deep[1]?.mate == null || deep[1].mate > 3)) return { theme: 'mate', solution: line, mateMoves: 3, difficulty: 3 };
    return null;
  }
  if (!(deep[0].mate === null && s1 >= 200 && s1 <= 2000 && opponentWasOk)) return null;
  // Outros lances que ganham quase o mesmo (até 0,8 peão) contam como certos; um lance "meio bom"
  // (entre 0,8 e 2 peões atrás) deixa a posição ambígua demais.
  const alts = deep.slice(1).filter((l) => l.mate === null && scoreOf(l) >= s1 - 80).map((l) => l.move);
  if (deep.slice(1).some((l) => scoreOf(l) < s1 - 80 && scoreOf(l) > s1 - 200)) return null;
  if (alts.length === deep.length - 1 && deep.length === 3) return null; // talvez haja ainda mais: não dá para saber
  const line = [deep[0].move];
  const t = new Chess(fen);
  const m1 = toMove(t, deep[0].move);
  const startMat = material(new Chess(fen), m1.color);
  // resposta do adversário e, se o próximo lance também for único, mais um lance
  const reply = (await sf.analyse(t.fen(), { depth: 13, multipv: 1 }))[0];
  if (reply && !t.isGameOver() && !alts.length) {
    toMove(t, reply.move);
    const nx = await sf.analyse(t.fen(), { depth: 13, multipv: 2 });
    if (nx[0] && nx[0].mate === null && scoreOf(nx[0]) - scoreOf(nx[1]) >= 200) {
      line.push(reply.move, nx[0].move);
      toMove(t, nx[0].move);
    }
  }
  const gain = material(t, m1.color) - startMat;
  const after1 = new Chess(fen);
  const mv = toMove(after1, deep[0].move);
  const before = new Chess(fen);
  const ev = detectEvents(after1, mv);
  const promo = line.some((u, i) => i % 2 === 0 && u.length === 5);
  let theme: PuzzleTheme = 'material';
  let keyPiece: PieceSymbol | undefined = mv.piece;
  const fork = ev.find((e) => e.type === 'fork');
  const lt = lineTactic(after1, mv);
  if (promo) theme = 'promotion';
  else if (fork && fork.type === 'fork') {
    theme = 'fork';
    keyPiece = fork.piece;
  } else if (discovered(before, after1, mv)) theme = 'discovered';
  // cravada e espeto: o lance alinha as peças (uma captura simples é só ganho de material)
  else if (lt && (!mv.captured || line.length === 3)) theme = lt;
  // Captura simples de peça solta, sem mais nada: só de vez em quando.
  const trivial = theme === 'material' && line.length === 1 && !!mv.captured;
  if (!(gain >= 2 || promo || line.length === 3 || theme !== 'material') || (trivial && rnd() < 0.85)) return null;
  const diff = (line.length === 3 ? (theme === 'material' ? 2 : 3) : theme === 'material' ? 1 : 2) as 1 | 2 | 3;
  return { theme, solution: line, difficulty: s1 < 400 && line.length === 3 ? 4 : diff, keyPiece, ...(alts.length ? { alternatives: { 0: alts } } : {}) };
}

async function main() {
  const sf = await Engine.start();
  const bank: Puzzle[] = existsSync(OUT) && args.acrescentar ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const seen = new Set(bank.map((p) => p.fen.split(' ').slice(0, 2).join(' ')));
  const count: Record<string, number> = {};
  for (const p of bank) {
    const k = p.theme === 'mate' ? `mate${p.mateIn ?? p.mateMoves}` : p.theme;
    count[k] = (count[k] ?? 0) + 1;
  }
  const cap = Number(args.porTema ?? 60);
  const key = (fen: string) => fen.split(' ').slice(0, 2).join(' ');

  function add(fen: string, built: Built | null) {
    if (!built || seen.has(key(fen))) return false;
    const kind = built.theme === 'mate' ? `mate${built.mateIn ?? built.mateMoves}` : built.theme;
    if ((count[kind] ?? 0) >= cap) return false;
    count[kind] = (count[kind] ?? 0) + 1;
    seen.add(key(fen));
    const id = `g${String(bank.length + 1).padStart(4, '0')}`;
    bank.push({ id, theme: built.theme, difficulty: built.difficulty, fen, solution: built.solution, ...(built.mateIn ? { mateIn: built.mateIn } : {}), ...(built.mateMoves ? { mateMoves: built.mateMoves } : {}), ...(built.alternatives ? { alternatives: built.alternatives } : {}), ...texts(fen, built, id) } as Puzzle);
    return true;
  }

  for (let g = 0; g < GAMES; g++) {
    await sf.newGame();
    const c = new Chess();
    let prevBest: number | null = null; // avaliação de quem jogou o último lance, antes dele
    let natural = 0;
    let lastPly = -100;
    for (let ply = 0; ply < 140 && !c.isGameOver(); ply++) {
      const fen = c.fen();
      // 1) A posição da partida: o adversário pode ter acabado de errar.
      if (ply >= 12 && natural < 2 && ply - lastPly >= 10 && add(fen, await buildPuzzle(sf, fen, prevBest))) {
        natural++;
        lastPly = ply;
      }
      const opts = await sf.analyse(fen, { depth: ply < 8 ? 6 : 8, multipv: ply < 8 ? 4 : 10 });
      if (!opts.length) break;
      const best = scoreOf(opts[0]);
      const blunders = opts.filter((o) => best - scoreOf(o) >= 250 && scoreOf(o) > -5000);
      // 2) Mineração: um erro que o lado da vez poderia cometer cria uma tática para o outro?
      if (ply >= 12 && ply % 2 === 0 && Math.abs(best) < 300) {
        for (const b of blunders.slice(0, 4)) {
          const t = new Chess(fen);
          toMove(t, b.move);
          if (t.isGameOver() || seen.has(key(t.fen()))) continue;
          if (add(t.fen(), await buildPuzzle(sf, t.fen(), best))) break;
        }
      }
      // 3) Escolhe o lance da partida: em geral o melhor, às vezes um pior (os erros criam táticas).
      let choice = opts[0];
      const roll = rnd();
      if (ply < 8) choice = pick(opts.filter((o) => best - scoreOf(o) <= 60));
      else if (roll < 0.12 && blunders.length) choice = pick(blunders);
      else if (roll < 0.2) choice = { ...opts[0], move: uci(pick(c.moves({ verbose: true }))) };
      else if (roll < 0.4) choice = pick(opts.slice(0, 4).filter((o) => best - scoreOf(o) <= 120));
      prevBest = best;
      toMove(c, choice.move);
    }
    if (process.env.DEBUG) console.log(JSON.stringify(STATS));
    process.stdout.write(`partida ${g + 1}/${GAMES}: ${bank.length} problemas ${JSON.stringify(count)}\n`);
    writeFileSync(OUT, JSON.stringify(bank, null, 0).replace(/\},\{/g, '},\n{') + '\n');
  }
  sf.quit();
  process.exit(0);
}

main();
