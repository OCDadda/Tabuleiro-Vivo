/**
 * Roteiros da Galeria de animações. Cada um parte de uma posição real e joga
 * lances reais: as animações saem da mesma detecção usada nas partidas.
 * `expect` é conferido em scenarios.test.ts.
 */
import type { Color, PieceSymbol } from 'chess.js';
import type { ItemKind } from '../../shared/catalog';
import type { TacticalEvent } from '../../chess/tactics';

export interface Scenario {
  id: string;
  group: string;
  title: string;
  description: string;
  fen: string;
  moves: string[];
  orientation?: Color;
  /** Cosméticos aplicados só nesta demonstração. */
  equip?: Partial<Record<ItemKind, string>>;
  /** Cena especial de mate (dama, bispo, cavalo ou torre). */
  scene?: 'q' | 'b' | 'n' | 'r';
  /** Evento que o último lance precisa gerar (ausente = lance simples). */
  expect?: { type: TacticalEvent['type']; piece?: PieceSymbol };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4_D5 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
const BACK_RANK = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';

export const SCENARIOS: Scenario[] = [
  // Movimento
  { id: 'move-slide', group: 'Movimento', title: 'Deslize', description: 'A peça desliza até a casa de destino (padrão).', fen: START, moves: ['e2e4', 'e7e5'], equip: { moveFx: 'move.deslize' } },
  { id: 'move-trail', group: 'Movimento', title: 'Rastro de luz', description: 'Efeito cosmético: um rastro breve marca o caminho.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.rastro' } },
  { id: 'move-hop', group: 'Movimento', title: 'Salto', description: 'A peça pula em arco e levanta poeira ao pousar.', fen: START, moves: ['g1f3', 'b8c6'], equip: { moveFx: 'move.salto' } },
  { id: 'move-comet', group: 'Movimento', title: 'Cometa', description: 'Um brilho cruza o caminho com cauda e faíscas.', fen: START, moves: ['e2e4', 'e7e5', 'f1c4'], equip: { moveFx: 'move.cometa' } },
  { id: 'move-echo', group: 'Movimento', title: 'Eco', description: 'Cópias translúcidas da peça ficam pelo caminho.', fen: START, moves: ['e2e4', 'e7e5', 'd1h5'], equip: { moveFx: 'move.eco' } },
  { id: 'move-ripple', group: 'Movimento', title: 'Ondas', description: 'A peça pousa como uma gota d\'água.', fen: START, moves: ['d2d4', 'd7d5'], equip: { moveFx: 'move.ondas' } },
  { id: 'move-fire', group: 'Movimento', title: 'Rastro de fogo', description: 'Chamas sobem pelo caminho da peça.', fen: START, moves: ['e2e4', 'e7e5', 'f1c4'], equip: { moveFx: 'move.fogo' } },
  { id: 'move-teleport', group: 'Movimento', title: 'Teleporte', description: 'A peça some num anel e se materializa no destino.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.teleporte' } },
  { id: 'move-lava', group: 'Movimento', title: 'Rastro de lava (Pacote Vulcão)', description: 'Um filete de lava esfria pelo caminho e solta brasas.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.lava', pieces: 'pieces.obsidiana', board: 'board.magma' } },
  { id: 'move-carpet', group: 'Movimento', title: 'Tapete vermelho (Pacote Corte Real)', description: 'Um tapete vermelho se desenrola pelo caminho.', fen: START, moves: ['e2e4', 'e7e5', 'f1c4'], equip: { moveFx: 'move.tapete', pieces: 'pieces.corte', board: 'board.salao' } },
  { id: 'move-skate', group: 'Movimento', title: 'Patinação (Pacote Inverno)', description: 'A peça desliza deixando riscos de gelo e flocos.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.patins', pieces: 'pieces.gelo', board: 'board.gelo' } },
  { id: 'move-bubbles', group: 'Movimento', title: 'Bolhas (Pacote Fundo do Mar)', description: 'Bolhas sobem pelo caminho da peça.', fen: START, moves: ['e2e4', 'e7e5', 'f1c4'], equip: { moveFx: 'move.bolhas', pieces: 'pieces.mar', board: 'board.recife' } },
  { id: 'move-folhas', group: 'Movimento', title: 'Folhas ao vento (Pacote Floresta)', description: 'Folhas caem pelo caminho da peça.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.folhas', pieces: 'pieces.musgo', board: 'board.clareira' } },
  { id: 'move-areia', group: 'Movimento', title: 'Rastro de areia (Pacote Faraó)', description: 'O vento leva a areia deixada pela peça.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.areia', pieces: 'pieces.farao', board: 'board.deserto' } },
  { id: 'move-pincel', group: 'Movimento', title: 'Trilha de pétalas (Pacote Sakura)', description: 'Umas poucas pétalas formam um rastro atrás da peça.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.pincel', pieces: 'pieces.porcelana', board: 'board.jardim' } },
  { id: 'move-morcegos', group: 'Movimento', title: 'Morcegos (Pacote Mansão Assombrada)', description: 'Morcegos voam junto com a peça.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.morcegos', pieces: 'pieces.assombrado', board: 'board.mansao' } },
  { id: 'move-cascos', group: 'Movimento', title: 'Ferraduras (Pacote Medieval)', description: 'Marcas de ferradura e poeira pelo caminho.', fen: START, moves: ['g1f3', 'g8f6'], equip: { moveFx: 'move.cascos', pieces: 'pieces.armadura', board: 'board.castelo' } },

  // Captura
  { id: 'cap-dust', group: 'Captura', title: 'Poeira', description: 'Captura com um sopro discreto (padrão).', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.poeira' }, expect: { type: 'capture' } },
  { id: 'cap-spark', group: 'Captura', title: 'Faísca', description: 'Efeito cosmético: pequenas faíscas douradas.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.faisca' }, expect: { type: 'capture' } },
  { id: 'cap-petal', group: 'Captura', title: 'Pétalas', description: 'Efeito cosmético: pétalas que somem rápido.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.petalas' }, expect: { type: 'capture' } },
  { id: 'cap-shatter', group: 'Captura', title: 'Estilhaços', description: 'A peça racha e se parte em cacos que voam.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.estilhacos' }, expect: { type: 'capture' } },
  { id: 'cap-portal', group: 'Captura', title: 'Portal', description: 'Um redemoinho suga a peça capturada.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.portal' }, expect: { type: 'capture' } },
  { id: 'cap-ko', group: 'Captura', title: 'Nocaute', description: 'POW! A peça sai voando na direção do golpe.', fen: 'rnbqkb1r/pppppppp/5n2/8/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 2', moves: ['f6e4'], equip: { captureFx: 'capture.nocaute' }, expect: { type: 'capture' } },
  { id: 'cap-bolt', group: 'Captura', title: 'Raio', description: 'Um raio cai na casa e a peça vira fumaça.', fen: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', moves: ['d1d5'], equip: { captureFx: 'capture.raio' }, expect: { type: 'capture' } },
  { id: 'cap-disintegrate', group: 'Captura', title: 'Desintegração', description: 'A peça se desfaz em pedacinhos levados pelo vento.', fen: '4k3/8/8/8/8/2n5/8/1B2K3 w - - 0 1', moves: ['b1d3', 'c3e2', 'e1e2'], equip: { captureFx: 'capture.pixels' }, expect: { type: 'capture' } },
  { id: 'cap-eruption', group: 'Captura', title: 'Erupção (Pacote Vulcão)', description: 'A casa racha, a lava sobe e a peça afunda.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.erupcao', pieces: 'pieces.obsidiana', board: 'board.magma' }, expect: { type: 'capture' } },
  { id: 'cap-trapdoor', group: 'Captura', title: 'Alçapão (Pacote Corte Real)', description: 'Um alçapão se abre e a peça cai na masmorra.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.alcapao', pieces: 'pieces.corte', board: 'board.salao' }, expect: { type: 'capture' } },
  { id: 'cap-freeze', group: 'Captura', title: 'Congelar (Pacote Inverno)', description: 'A peça vira um bloco de gelo e se estilhaça.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.congelar', pieces: 'pieces.gelo', board: 'board.gelo' }, expect: { type: 'capture' } },
  { id: 'cap-clam', group: 'Captura', title: 'Ostra gigante (Pacote Fundo do Mar)', description: 'Uma ostra engole a peça e mostra uma pérola.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.concha', pieces: 'pieces.mar', board: 'board.recife' }, expect: { type: 'capture' } },
  { id: 'cap-vinhas', group: 'Captura', title: 'Vinhas (Pacote Floresta)', description: 'Vinhas enrolam a peça e a puxam para a terra.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.vinhas', pieces: 'pieces.musgo', board: 'board.clareira' }, expect: { type: 'capture' } },
  { id: 'cap-areia', group: 'Captura', title: 'Areia movediça (Pacote Faraó)', description: 'Um redemoinho de areia engole a peça.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.areia', pieces: 'pieces.farao', board: 'board.deserto' }, expect: { type: 'capture' } },
  { id: 'cap-grou', group: 'Captura', title: 'Grou de papel (Pacote Sakura)', description: 'A peça vira um grou de papel e voa.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.grou', pieces: 'pieces.porcelana', board: 'board.jardim' }, expect: { type: 'capture' } },
  { id: 'cap-alma', group: 'Captura', title: 'Alma penada (Pacote Mansão Assombrada)', description: 'O fantasma da peça sai flutuando.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.alma', pieces: 'pieces.assombrado', board: 'board.mansao' }, expect: { type: 'capture' } },
  { id: 'cap-catapulta', group: 'Captura', title: 'Catapulta (Pacote Medieval)', description: 'Uma pedra cai do céu e esmaga a peça.', fen: AFTER_E4_D5, moves: ['e4d5'], equip: { captureFx: 'capture.catapulta', pieces: 'pieces.armadura', board: 'board.castelo' }, expect: { type: 'capture' } },

  // Lances especiais
  { id: 'castle-k', group: 'Lances especiais', title: 'Roque pequeno', description: 'Arcos mostram o rei e a torre trocando de lugar.', fen: '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', moves: ['e1g1'], expect: { type: 'castle' } },
  { id: 'castle-q', group: 'Lances especiais', title: 'Roque grande', description: 'O mesmo efeito, para o lado da dama.', fen: '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', moves: ['e1c1'], expect: { type: 'castle' } },
  { id: 'promo', group: 'Lances especiais', title: 'Promoção', description: 'A nova peça surge com um brilho na casa.', fen: '8/2P4k/8/8/8/8/8/K7 w - - 0 1', moves: ['c7c8q'], expect: { type: 'promotion' } },

  // Poses de ameaça (xeque)
  { id: 'chk-b', group: 'Xeque: poses de ameaça', title: 'Bispo — mini sniper', description: 'O bispo mira no rei com luneta e laser.', fen: 'rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['f1b5'], expect: { type: 'check', piece: 'b' } },
  { id: 'chk-n', group: 'Xeque: poses de ameaça', title: 'Cavalo — lança', description: 'O cavalo aponta a lança e avança.', fen: '4k3/8/8/8/4N3/8/8/4K3 w - - 0 1', moves: ['e4d6'], expect: { type: 'check', piece: 'n' } },
  { id: 'chk-q', group: 'Xeque: poses de ameaça', title: 'Dama — espada', description: 'A dama ergue a espada em direção ao rei.', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', moves: ['d1h5'], expect: { type: 'check', piece: 'q' } },
  { id: 'chk-r', group: 'Xeque: poses de ameaça', title: 'Torre — canhãozinho', description: 'A torre prepara o canhão (que nunca dispara).', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', moves: ['a1a8'], expect: { type: 'check', piece: 'r' } },
  { id: 'chk-p', group: 'Xeque: poses de ameaça', title: 'Peão — lança curta', description: 'Até o peão ameaça o rei.', fen: '8/8/8/3k4/8/4P3/8/4K3 w - - 0 1', moves: ['e3e4'], expect: { type: 'check', piece: 'p' } },
  { id: 'chk-disc', group: 'Xeque: poses de ameaça', title: 'Xeque descoberto', description: 'O cavalo sai da frente e quem ameaça é a torre.', fen: '3qk2r/p5pp/8/4N3/8/8/5PPP/4R1K1 w - - 0 1', moves: ['e5c6'], expect: { type: 'check', piece: 'r' } },

  // Táticas
  { id: 'fork-n', group: 'Táticas', title: 'Garfo de cavalo', description: 'Linhas ligam o cavalo ao rei e à torre atacados.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], expect: { type: 'fork' } },
  { id: 'fork-reticle', group: 'Táticas', title: 'Garfo — Miras', description: 'Miras travam em cada peça atacada.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.miras' }, expect: { type: 'fork' } },
  { id: 'fork-chains', group: 'Táticas', title: 'Garfo — Correntes', description: 'Correntes e cadeados prendem os alvos.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.correntes' }, expect: { type: 'fork' } },
  { id: 'fork-shock', group: 'Táticas', title: 'Garfo — Onda de choque', description: 'Ondas saem da peça e os alvos tremem.', fen: '6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1', moves: ['d4d5'], equip: { forkFx: 'fork.choque' }, expect: { type: 'fork' } },
  { id: 'fork-bolts', group: 'Táticas', title: 'Garfo — Raios', description: 'Raios elétricos acertam cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.raios' }, expect: { type: 'fork' } },
  { id: 'fork-cutlery', group: 'Táticas', title: 'Garfo — Garfo de mesa', description: 'Um garfo de verdade aponta para os alvos.', fen: '6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1', moves: ['d4d5'], equip: { forkFx: 'fork.talher' }, expect: { type: 'fork' } },
  { id: 'fork-fissures', group: 'Táticas', title: 'Garfo — Fissuras de lava (Pacote Vulcão)', description: 'Rachaduras incandescentes correm até cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.fissuras', pieces: 'pieces.obsidiana', board: 'board.magma' }, expect: { type: 'fork' } },
  { id: 'fork-heralds', group: 'Táticas', title: 'Garfo — Arautos (Pacote Corte Real)', description: 'Trombetas tocam e as notas voam até os alvos.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.arautos', pieces: 'pieces.corte', board: 'board.salao' }, expect: { type: 'fork' } },
  { id: 'fork-gust', group: 'Táticas', title: 'Garfo — Rajada gélida (Pacote Inverno)', description: 'Vento gelado leva flocos até cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.gelido', pieces: 'pieces.gelo', board: 'board.gelo' }, expect: { type: 'fork' } },
  { id: 'fork-tentacles', group: 'Táticas', title: 'Garfo — Tentáculos (Pacote Fundo do Mar)', description: 'Tentáculos agarram as peças atacadas.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.tentaculos', pieces: 'pieces.mar', board: 'board.recife' }, expect: { type: 'fork' } },
  { id: 'fork-raizes', group: 'Táticas', title: 'Garfo — Raízes (Pacote Floresta)', description: 'Raízes correm e brotam em cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.raizes', pieces: 'pieces.musgo', board: 'board.clareira' }, expect: { type: 'fork' } },
  { id: 'fork-escaravelhos', group: 'Táticas', title: 'Garfo — Escaravelhos (Pacote Faraó)', description: 'Escaravelhos correm até cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.escaravelhos', pieces: 'pieces.farao', board: 'board.deserto' }, expect: { type: 'fork' } },
  { id: 'fork-lanternas', group: 'Táticas', title: 'Garfo — Lanternas (Pacote Sakura)', description: 'Lanternas de papel flutuam até os alvos.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.lanternas', pieces: 'pieces.porcelana', board: 'board.jardim' }, expect: { type: 'fork' } },
  { id: 'fork-teia', group: 'Táticas', title: 'Garfo — Teia de aranha (Pacote Mansão Assombrada)', description: 'Teias prendem os alvos e aranhas descem.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.teia', pieces: 'pieces.assombrado', board: 'board.mansao' }, expect: { type: 'fork' } },
  { id: 'fork-flechas', group: 'Táticas', title: 'Garfo — Chuva de flechas (Pacote Medieval)', description: 'Flechas voam em arco até cada alvo.', fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'], equip: { forkFx: 'fork.flechas', pieces: 'pieces.armadura', board: 'board.castelo' }, expect: { type: 'fork' } },
  { id: 'fork-p', group: 'Táticas', title: 'Garfo de peão', description: 'Um peão protegido ataca cavalo e bispo.', fen: '6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1', moves: ['d4d5'], expect: { type: 'fork' } },

  // Fim de partida
  { id: 'mate-crown', group: 'Fim de partida', title: 'Xeque-mate — Coroa caída', description: 'A peça que deu mate se destaca e o rei tomba (padrão).', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.coroa' }, expect: { type: 'checkmate' } },
  { id: 'mate-eclipse', group: 'Fim de partida', title: 'Xeque-mate — Eclipse', description: 'Efeito cosmético: uma sombra cobre o rei derrotado.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.eclipse' }, expect: { type: 'checkmate' } },
  { id: 'mate-crownfly', group: 'Fim de partida', title: 'Xeque-mate — Coroa voadora', description: 'A coroa salta, gira no ar e quica no tabuleiro.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.coroa-voadora' }, expect: { type: 'checkmate' } },
  { id: 'mate-flag', group: 'Fim de partida', title: 'Xeque-mate — Bandeira branca', description: 'O rei ergue a bandeira branca.', fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', moves: ['h1h8'], equip: { mateFx: 'mate.bandeira' }, expect: { type: 'checkmate' } },
  { id: 'mate-confetti', group: 'Fim de partida', title: 'Xeque-mate — Confete', description: 'Explosão de confete nas cores do vencedor.', fen: '6k1/5p1p/5QpP/8/8/8/5PP1/6K1 w - - 0 1', moves: ['f6g7'], equip: { mateFx: 'mate.confete' }, expect: { type: 'checkmate' } },
  { id: 'mate-quake', group: 'Fim de partida', title: 'Xeque-mate — Terremoto', description: 'O tabuleiro treme, racha e o rei afunda.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.terremoto' }, expect: { type: 'checkmate' } },
  { id: 'mate-hole', group: 'Fim de partida', title: 'Xeque-mate — Buraco negro', description: 'Um vórtice escuro suga o rei.', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', moves: ['g5f7'], equip: { mateFx: 'mate.buraco-negro' }, expect: { type: 'checkmate' } },
  { id: 'mate-volcano', group: 'Fim de partida', title: 'Xeque-mate — Vulcão (Pacote Vulcão)', description: 'O rei afunda na lava e um vulcão entra em erupção.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.vulcao', pieces: 'pieces.obsidiana', board: 'board.magma' }, expect: { type: 'checkmate' } },
  { id: 'mate-fanfare', group: 'Fim de partida', title: 'Xeque-mate — Fanfarra (Pacote Corte Real)', description: 'Estandartes e trombetas saúdam o vencedor; o rei se curva.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.fanfarra', pieces: 'pieces.corte', board: 'board.salao' }, expect: { type: 'checkmate' } },
  { id: 'mate-blizzard', group: 'Fim de partida', title: 'Xeque-mate — Nevasca (Pacote Inverno)', description: 'Neve cai e o rei congela num bloco de gelo.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.nevasca', pieces: 'pieces.gelo', board: 'board.gelo' }, expect: { type: 'checkmate' } },
  { id: 'mate-shipwreck', group: 'Fim de partida', title: 'Xeque-mate — Naufrágio (Pacote Fundo do Mar)', description: 'Uma onda passa e o rei afunda entre bolhas.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.naufragio', pieces: 'pieces.mar', board: 'board.recife' }, expect: { type: 'checkmate' } },
  { id: 'mate-bosque', group: 'Fim de partida', title: 'Xeque-mate — Bosque (Pacote Floresta)', description: 'Vinhas e cogumelos tomam o rei.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.bosque', pieces: 'pieces.musgo', board: 'board.clareira' }, expect: { type: 'checkmate' } },
  { id: 'mate-mumia', group: 'Fim de partida', title: 'Xeque-mate — Múmia (Pacote Faraó)', description: 'Tempestade de areia e o rei vira múmia.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.mumia', pieces: 'pieces.farao', board: 'board.deserto' }, expect: { type: 'checkmate' } },
  { id: 'mate-sakura', group: 'Fim de partida', title: 'Xeque-mate — Lua e cerejeira (Pacote Sakura)', description: 'A lua nasce, pétalas caem e o rei vira pedra.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.sakura', pieces: 'pieces.porcelana', board: 'board.jardim' }, expect: { type: 'checkmate' } },
  { id: 'mate-lapide', group: 'Fim de partida', title: 'Xeque-mate — Lápide (Pacote Mansão Assombrada)', description: 'Morcegos voam e uma lápide sobe no lugar do rei.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.lapide', pieces: 'pieces.assombrado', board: 'board.mansao' }, expect: { type: 'checkmate' } },
  { id: 'mate-cerco', group: 'Fim de partida', title: 'Xeque-mate — Cerco (Pacote Medieval)', description: 'A grade do castelo despenca sobre o rei.', fen: BACK_RANK, moves: ['d1d8'], equip: { mateFx: 'mate.cerco', pieces: 'pieces.armadura', board: 'board.castelo' }, expect: { type: 'checkmate' } },
  { id: 'mate-queen', group: 'Fim de partida', title: 'Mate da dama (cena especial)', description: 'A dama encosta a espada no pescoço do rei. Dá para pular.', fen: '6k1/5p1p/5QpP/8/8/8/5PP1/6K1 w - - 0 1', moves: ['f6g7'], scene: 'q', expect: { type: 'checkmate', piece: 'q' } },
  { id: 'mate-bishop', group: 'Fim de partida', title: 'Mate do bispo (cena especial)', description: 'O bispo mira, dispara e o rei tomba nocauteado.', fen: '6bk/7p/8/8/5B2/8/8/2K5 w - - 0 1', moves: ['f4e5'], scene: 'b', expect: { type: 'checkmate', piece: 'b' } },
  { id: 'mate-knight', group: 'Fim de partida', title: 'Mate do cavalo (cena especial)', description: 'O cavalo investe com a lança e derruba o rei.', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', moves: ['g5f7'], scene: 'n', expect: { type: 'checkmate', piece: 'n' } },
  { id: 'mate-rook', group: 'Fim de partida', title: 'Mate da torre (cena especial)', description: 'A torre acende o pavio e o canhão derruba o rei.', fen: BACK_RANK, moves: ['d1d8'], scene: 'r', expect: { type: 'checkmate', piece: 'r' } },
  { id: 'draw-stale', group: 'Fim de partida', title: 'Empate por afogamento', description: 'O tabuleiro perde a cor e o empate é anunciado.', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', moves: ['c1c7'], expect: { type: 'draw' } },
];
