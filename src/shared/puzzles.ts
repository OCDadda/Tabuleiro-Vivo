/**
 * Problemas táticos originais, criados para este projeto.
 * `solution` alterna lances do jogador e respostas do adversário (UCI),
 * sempre começando pelo jogador. Todos são verificados em src/chess/puzzle.test.ts.
 *
 * Para problemas de mate (`mateIn`), qualquer lance que force o mate no número
 * de lances indicado é aceito — a verificação é feita por busca exaustiva.
 */
export type PuzzleTheme = 'mate' | 'fork' | 'pin' | 'discovered' | 'promotion';

export const THEME_LABEL: Record<PuzzleTheme, string> = {
  mate: 'Xeque-mate',
  fork: 'Garfo',
  pin: 'Cravada',
  discovered: 'Ataque descoberto',
  promotion: 'Promoção',
};

export interface Puzzle {
  id: string;
  title: string;
  theme: PuzzleTheme;
  difficulty: 1 | 2 | 3 | 4;
  fen: string;
  solution: string[];
  mateIn?: number;
  /** Lances alternativos aceitos por índice (somente lances do jogador). */
  alternatives?: Record<number, string[]>;
  goal: string;
  hint: string;
  explanation: string;
}

export const PUZZLES: Puzzle[] = [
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

export function getPuzzle(id: string): Puzzle | undefined {
  return PUZZLES.find((p) => p.id === id);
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
