/**
 * Problemas táticos originais, criados para este projeto.
 * `solution` alterna lances do jogador e respostas do adversário (UCI),
 * sempre começando pelo jogador. Todos são verificados em src/chess/puzzle.test.ts.
 *
 * Para problemas de mate (`mateIn`), qualquer lance que force o mate no número
 * de lances indicado é aceito — a verificação é feita por busca exaustiva.
 */
import BANK_JSON from './puzzleBank.json';

export type PuzzleTheme = 'mate' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'promotion' | 'material';

export const THEME_LABEL: Record<PuzzleTheme, string> = {
  mate: 'Xeque-mate',
  fork: 'Garfo',
  pin: 'Cravada',
  discovered: 'Ataque descoberto',
  promotion: 'Promoção',
  skewer: 'Espeto',
  material: 'Ganho de material',
};

export interface Puzzle {
  id: string;
  title: string;
  theme: PuzzleTheme;
  difficulty: 1 | 2 | 3 | 4;
  fen: string;
  solution: string[];
  mateIn?: number;
  /** Mate em N com linha fixa (sem busca exaustiva, que seria lenta em N ≥ 3). */
  mateMoves?: number;
  /** Lances alternativos aceitos por índice (somente lances do jogador). */
  alternatives?: Record<number, string[]>;
  goal: string;
  hint: string;
  explanation: string;
}

const HANDMADE: Puzzle[] = [
  {
    id: 'p01-corredor',
    title: 'O corredor fechado',
    theme: 'mate',
    difficulty: 1,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    mateIn: 1,
    goal: 'Brancas jogam e dão xeque-mate em 1.',
    hint: 'O rei preto está preso atrás dos próprios peões.',
    explanation: 'A torre chega à oitava fileira com xeque. Os peões em f7, g7 e h7 bloqueiam a fuga do rei, e f8/h8 também são controladas pela torre.',
  },
  {
    id: 'p02-dama-canto',
    title: 'Encurralado no canto',
    theme: 'mate',
    difficulty: 1,
    fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1',
    solution: ['h1h8'],
    mateIn: 1,
    goal: 'Brancas jogam e dão xeque-mate em 1.',
    hint: 'O seu rei já controla a7 e b7. Falta uma linha.',
    explanation: 'O rei branco em b6 tira as casas a7, b7 e c7. Basta a dama dar xeque numa linha que também cubra b8 — a oitava fileira ou a diagonal até b7.',
  },
  {
    id: 'p03-beijo',
    title: 'Encostado no rei',
    theme: 'mate',
    difficulty: 1,
    fen: '6k1/5p1p/5QpP/8/8/8/5PP1/6K1 w - - 0 1',
    solution: ['f6g7'],
    mateIn: 1,
    goal: 'Brancas jogam e dão xeque-mate em 1.',
    hint: 'O peão em h6 pode proteger uma casa muito importante.',
    explanation: 'A dama vai a g7, colada ao rei, protegida pelo peão de h6. O rei não pode capturá-la e todas as casas de fuga ficam controladas.',
  },
  {
    id: 'p04-coroacao',
    title: 'Coroação com estilo',
    theme: 'promotion',
    difficulty: 1,
    fen: '1k6/4P3/1K6/8/8/8/8/8 w - - 0 1',
    solution: ['e7e8q'],
    mateIn: 1,
    goal: 'Brancas jogam e dão xeque-mate em 1.',
    hint: 'Um peão que chega ao fim do tabuleiro vira outra peça.',
    explanation: 'O peão promove na oitava fileira e a nova peça dá xeque ao longo dela. O rei branco cobre a7, b7 e c7. Promover a torre também funcionaria!',
  },
  {
    id: 'p05-garfo-peao',
    title: 'O peão atrevido',
    theme: 'fork',
    difficulty: 2,
    fen: '6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1',
    solution: ['d4d5', 'e6d7', 'd5c6'],
    goal: 'Brancas jogam e ganham material.',
    hint: 'Um único peão pode atacar duas peças ao mesmo tempo.',
    explanation: 'd5 ataca o cavalo em c6 e o bispo em e6 ao mesmo tempo — um garfo de peão. O peão está protegido por e4, então as pretas só conseguem salvar uma das peças.',
  },
  {
    id: 'p06-garfo-cavalo',
    title: 'Salto duplo',
    theme: 'fork',
    difficulty: 2,
    fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1',
    solution: ['b5c7', 'e8d7', 'c7a8'],
    goal: 'Brancas jogam e ganham material.',
    hint: 'Procure uma casa de onde o cavalo dê xeque e ataque outra peça.',
    explanation: 'Cc7+ ataca o rei em e8 e a torre em a8 ao mesmo tempo. Como o rei precisa sair do xeque, o cavalo captura a torre no lance seguinte.',
  },
  {
    id: 'p07-cravada',
    title: 'Presa na diagonal',
    theme: 'pin',
    difficulty: 2,
    fen: 'r5k1/6pp/8/3q4/8/1P6/P4PPP/R4BK1 w - - 0 1',
    solution: ['f1c4', 'd5c4', 'b3c4'],
    goal: 'Brancas jogam e ganham a dama.',
    hint: 'A dama preta e o rei estão na mesma diagonal.',
    explanation: 'Bc4 crava a dama: ela não pode sair da diagonal sem deixar o próprio rei em xeque. O bispo é protegido pelo peão de b3, então a dama se perde por um bispo.',
  },
  {
    id: 'p08-descoberto',
    title: 'A cortina se abre',
    theme: 'discovered',
    difficulty: 3,
    fen: '3qk2r/p5pp/8/4N3/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e5c6', 'e8f8', 'c6d8'],
    goal: 'Brancas jogam e ganham a dama.',
    hint: 'Se o cavalo sair da coluna e, quem dá xeque?',
    explanation: 'Ao sair de e5, o cavalo descobre o xeque da torre em e1. As pretas precisam cuidar do rei, e o cavalo, agora em c6, captura a dama em d8.',
  },
  {
    id: 'p09-escada',
    title: 'A escada',
    theme: 'mate',
    difficulty: 3,
    fen: 'k7/8/8/8/8/8/6R1/5R1K w - - 0 1',
    solution: ['g2g7', 'a8b8', 'f1f8'],
    mateIn: 2,
    goal: 'Brancas jogam e dão xeque-mate em 2.',
    hint: 'Uma torre fecha uma fileira; a outra dá o golpe final.',
    explanation: 'A primeira torre corta a sétima fileira, prendendo o rei na última. A segunda torre chega à oitava fileira com mate. As torres trabalham juntas, como degraus de uma escada.',
  },
  {
    id: 'p10-sufocado',
    title: 'Sem ar',
    theme: 'mate',
    difficulty: 4,
    fen: 'r4r1k/6pp/1q5N/3Q4/8/8/5PPP/6K1 w - - 0 1',
    solution: ['d5g8', 'f8g8', 'h6f7'],
    mateIn: 2,
    goal: 'Brancas jogam e dão xeque-mate em 2.',
    hint: 'Às vezes é preciso oferecer a dama para que o rei fique cercado pelas próprias peças.',
    explanation: 'Dg8+! O rei não pode capturar porque o cavalo protege g8, então a torre captura. Agora o rei está cercado pelas próprias peças e Cf7 dá o mate sufocado.',
  },
];

/** Problemas gerados por scripts/gerar-problemas.ts (partidas do Stockfish), conferidos em puzzleBank.test.ts. */
const BANK = BANK_JSON as Puzzle[];

/** Todos os problemas: os feitos à mão primeiro, depois os gerados. */
export const PUZZLES: Puzzle[] = [...HANDMADE, ...BANK];

const BY_ID = new Map(PUZZLES.map((p) => [p.id, p]));

export function getPuzzle(id: string): Puzzle | undefined {
  return BY_ID.get(id);
}

/* ---------------------------------------------------------------- trilhas por tema */

export type TrackId = 'mate1' | 'mate2' | 'mate3' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'promotion' | 'material';

export interface Track {
  id: TrackId;
  title: string;
  /** O conceito em uma ou duas frases, para quem está aprendendo. */
  lesson: string;
  /** Peça que ilustra o cartão do tema. */
  icon: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
}

export const TRACKS: Track[] = [
  { id: 'mate1', title: 'Mate em 1', icon: 'k', lesson: 'Um lance só: dê xeque de um jeito que o rei não tenha casa para fugir, nem peça para bloquear ou capturar quem ataca.' },
  { id: 'mate2', title: 'Mate em 2', icon: 'q', lesson: 'O primeiro lance prepara a rede (um xeque ou uma ameaça que não dá para parar) e o segundo fecha.' },
  { id: 'mate3', title: 'Mate em 3', icon: 'q', lesson: 'Combinações mais longas: xeques que empurram o rei para onde as suas peças já esperam por ele.' },
  { id: 'fork', title: 'Garfo', icon: 'n', lesson: 'Uma peça ataca duas ao mesmo tempo. O adversário só salva uma. O cavalo é o rei dos garfos.' },
  { id: 'pin', title: 'Cravada', icon: 'b', lesson: 'A peça atacada não pode sair da linha, porque atrás dela há outra mais valiosa (às vezes o rei).' },
  { id: 'skewer', title: 'Espeto', icon: 'r', lesson: 'O contrário da cravada: você ataca a peça mais valiosa, ela foge, e a que estava atrás fica exposta.' },
  { id: 'discovered', title: 'Ataque descoberto', icon: 'b', lesson: 'Mexa uma peça que está na frente de outra: a de trás passa a atacar, e você ganha duas ameaças com um lance.' },
  { id: 'promotion', title: 'Promoção', icon: 'p', lesson: 'Um peão que chega à última fileira vira dama (ou outra peça). Muitas vezes vale abrir caminho para ele.' },
  { id: 'material', title: 'Ganho de material', icon: 'r', lesson: 'Peças soltas, mal defendidas ou sobrecarregadas: ache a captura ou a ameaça que ganha material.' },
];

/** A trilha de um problema (os de mate se dividem pelo número de lances). */
export function trackOf(p: Puzzle): TrackId {
  if (p.theme === 'mate') {
    const n = p.mateIn ?? p.mateMoves ?? 1;
    return n <= 1 ? 'mate1' : n === 2 ? 'mate2' : 'mate3';
  }
  return p.theme;
}

export function puzzlesOf(track: TrackId): Puzzle[] {
  return PUZZLES.filter((p) => trackOf(p) === track).sort((a, b) => a.difficulty - b.difficulty);
}

export function getTrack(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}

/** O próximo problema ainda não resolvido da mesma trilha (ou de qualquer uma, se ela acabou). */
export function nextPuzzle(after: Puzzle, solved: Set<string>): Puzzle | undefined {
  const same = puzzlesOf(trackOf(after));
  const i = same.findIndex((p) => p.id === after.id);
  return same.slice(i + 1).find((p) => !solved.has(p.id)) ?? same.find((p) => !solved.has(p.id) && p.id !== after.id) ?? PUZZLES.find((p) => !solved.has(p.id) && p.id !== after.id);
}

/** Estrutura para lições futuras (aberturas e finais). Ainda sem conteúdo. */
export interface LessonTrack {
  id: string;
  title: string;
  description: string;
  status: 'available' | 'coming-soon';
}

export const LESSON_TRACKS: LessonTrack[] = [
  { id: 'tactics', title: 'Táticas', description: 'Garfos, cravadas, ataques descobertos e mates.', status: 'available' },
  { id: 'openings', title: 'Aberturas', description: 'Princípios de desenvolvimento e planos típicos.', status: 'coming-soon' },
  { id: 'endgames', title: 'Finais', description: 'Rei e peão, torres ativas e técnicas de mate.', status: 'coming-soon' },
];
