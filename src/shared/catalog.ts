/**
 * Catálogo de itens cosméticos. Itens são puramente visuais: nenhum deles
 * altera regras, tempo, força das peças ou chance de vitória.
 *
 * O preço oficial vive aqui e é lido pelo SERVIDOR na hora da compra —
 * qualquer preço enviado pelo navegador é ignorado.
 */
export type ItemKind = 'pieces' | 'board' | 'moveFx' | 'captureFx' | 'forkFx' | 'mateFx' | 'frame' | 'avatar';

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  description: string;
  /** 0 = gratuito e liberado para todos. */
  price: number;
  /** Arte provisória (placeholder) que ainda será substituída. */
  placeholder?: boolean;
  /** Item que não está à venda: é desbloqueado por uma conquista conferida no servidor. */
  unlock?: { kind: 'beatTrainer'; level: number; hint: string };
}

export const KIND_LABEL: Record<ItemKind, string> = {
  pieces: 'Peças',
  board: 'Tabuleiros',
  moveFx: 'Movimento',
  captureFx: 'Captura',
  forkFx: 'Garfo',
  mateFx: 'Xeque-mate',
  frame: 'Molduras',
  avatar: 'Avatares',
};

export const KIND_ORDER: ItemKind[] = ['pieces', 'board', 'moveFx', 'captureFx', 'forkFx', 'mateFx', 'frame', 'avatar'];

export const CATALOG: CatalogItem[] = [
  // Peças
  { id: 'pieces.facetado', kind: 'pieces', name: 'Facetado', description: 'Peças geométricas com facetas suaves. Padrão.', price: 0 },
  { id: 'pieces.seixo', kind: 'pieces', name: 'Seixo', description: 'Formas arredondadas, como pedras de rio.', price: 120 },
  { id: 'pieces.traco', kind: 'pieces', name: 'Traço', description: 'Contornos finos de nanquim.', price: 150 },
  { id: 'pieces.vitral', kind: 'pieces', name: 'Vitral', description: 'Peças translúcidas em tons de vitral.', price: 220, placeholder: true },
  { id: 'pieces.madeira', kind: 'pieces', name: 'Madeira', description: 'Bordo claro e nogueira, com veios.', price: 90 },
  { id: 'pieces.marmore', kind: 'pieces', name: 'Mármore', description: 'Mármore branco e verde profundo.', price: 140 },
  { id: 'pieces.origami', kind: 'pieces', name: 'Origami', description: 'Peças de papel dobrado, com facetas de luz e sombra.', price: 180 },
  { id: 'pieces.pixel', kind: 'pieces', name: 'Pixel 8-bit', description: 'Pixel art no estilo dos videogames antigos.', price: 200 },
  { id: 'pieces.neon', kind: 'pieces', name: 'Neon', description: 'Contornos brilhantes em ciano e magenta.', price: 250 },

  // Tabuleiros
  { id: 'board.pergaminho', kind: 'board', name: 'Pergaminho', description: 'Creme e nogueira. Padrão.', price: 0 },
  { id: 'board.contraste', kind: 'board', name: 'Alto contraste', description: 'Máxima legibilidade. Sempre gratuito.', price: 0 },
  { id: 'board.jade', kind: 'board', name: 'Jade', description: 'Verdes serenos de pedra polida.', price: 100 },
  { id: 'board.cobre', kind: 'board', name: 'Noite de cobre', description: 'Cobre envelhecido e azul-petróleo.', price: 140 },
  { id: 'board.mare', kind: 'board', name: 'Maré baixa', description: 'Areia molhada e azul profundo.', price: 180 },

  // Movimento
  { id: 'move.deslize', kind: 'moveFx', name: 'Deslize', description: 'A peça desliza até a casa. Padrão.', price: 0 },
  { id: 'move.rastro', kind: 'moveFx', name: 'Rastro de luz', description: 'Um rastro breve marca o caminho.', price: 80 },
  { id: 'move.salto', kind: 'moveFx', name: 'Salto', description: 'A peça pula em arco até a casa e levanta poeira ao pousar.', price: 100 },
  { id: 'move.cometa', kind: 'moveFx', name: 'Cometa', description: 'Um brilho cruza o caminho com cauda e faíscas.', price: 110 },
  { id: 'move.eco', kind: 'moveFx', name: 'Eco', description: 'Cópias translúcidas da peça ficam pelo caminho.', price: 120 },
  { id: 'move.ondas', kind: 'moveFx', name: 'Ondas', description: 'A peça pousa como uma gota d\'água, com ondulações.', price: 130 },
  { id: 'move.fogo', kind: 'moveFx', name: 'Rastro de fogo', description: 'Chamas sobem pelo caminho da peça.', price: 150 },
  { id: 'move.teleporte', kind: 'moveFx', name: 'Teleporte', description: 'A peça some num anel e se materializa no destino.', price: 180 },

  // Captura
  { id: 'capture.poeira', kind: 'captureFx', name: 'Poeira', description: 'Um sopro discreto na captura. Padrão.', price: 0 },
  { id: 'capture.faisca', kind: 'captureFx', name: 'Faísca', description: 'Pequenas faíscas douradas.', price: 90 },
  { id: 'capture.petalas', kind: 'captureFx', name: 'Pétalas', description: 'Pétalas que somem rapidamente.', price: 110 },
  { id: 'capture.estilhacos', kind: 'captureFx', name: 'Estilhaços', description: 'A peça capturada racha e se parte em cacos que voam.', price: 150 },
  { id: 'capture.portal', kind: 'captureFx', name: 'Portal', description: 'Um redemoinho aparece e suga a peça capturada.', price: 160 },
  { id: 'capture.nocaute', kind: 'captureFx', name: 'Nocaute', description: 'POW! A peça capturada sai voando do tabuleiro, girando.', price: 170 },
  { id: 'capture.raio', kind: 'captureFx', name: 'Raio', description: 'Um raio cai na casa e a peça vira fumaça.', price: 190 },
  { id: 'capture.pixels', kind: 'captureFx', name: 'Desintegração', description: 'A peça se desfaz em pedacinhos levados pelo vento.', price: 210 },

  // Xeque-mate
  { id: 'fork.linhas', kind: 'forkFx', name: 'Linhas douradas', description: 'Linhas tracejadas ligam a peça aos alvos. Padrão.', price: 0 },
  { id: 'fork.miras', kind: 'forkFx', name: 'Miras', description: 'Miras giram e travam em cada peça atacada.', price: 100 },
  { id: 'fork.correntes', kind: 'forkFx', name: 'Correntes', description: 'Correntes se estendem e cadeados prendem os alvos.', price: 130 },
  { id: 'fork.choque', kind: 'forkFx', name: 'Onda de choque', description: 'Ondas saem da peça e os alvos tremem.', price: 140 },
  { id: 'fork.raios', kind: 'forkFx', name: 'Raios', description: 'Raios elétricos acertam cada peça atacada.', price: 170 },
  { id: 'fork.talher', kind: 'forkFx', name: 'Garfo de mesa', description: 'Um garfo de verdade aparece e aponta para os alvos.', price: 190 },

  { id: 'mate.coroa', kind: 'mateFx', name: 'Coroa caída', description: 'O rei derrotado tomba. Padrão.', price: 0 },
  { id: 'mate.eclipse', kind: 'mateFx', name: 'Eclipse', description: 'Uma sombra cobre o rei derrotado.', price: 160 },
  { id: 'mate.coroa-voadora', kind: 'mateFx', name: 'Coroa voadora', description: 'A coroa do rei salta, gira no ar e quica no tabuleiro.', price: 140 },
  { id: 'mate.bandeira', kind: 'mateFx', name: 'Bandeira branca', description: 'O rei ergue uma bandeirinha branca e pede arrego.', price: 150 },
  { id: 'mate.confete', kind: 'mateFx', name: 'Confete', description: 'Explosão de confete nas cores do vencedor.', price: 180 },
  { id: 'mate.terremoto', kind: 'mateFx', name: 'Terremoto', description: 'O tabuleiro treme, racha e o rei afunda.', price: 220 },
  { id: 'mate.buraco-negro', kind: 'mateFx', name: 'Buraco negro', description: 'Um vórtice escuro se abre e suga o rei.', price: 250 },

  // Molduras
  { id: 'frame.simples', kind: 'frame', name: 'Simples', description: 'Moldura discreta. Padrão.', price: 0 },
  { id: 'frame.louro', kind: 'frame', name: 'Ramo dourado', description: 'Anel dourado em dois tons.', price: 60 },
  { id: 'frame.astro', kind: 'frame', name: 'Órbita', description: 'Anel com pequenos astros.', price: 90 },

  // Avatares
  { id: 'avatar.torre', kind: 'avatar', name: 'Torre índigo', description: 'Avatar padrão.', price: 0 },
  { id: 'avatar.cavalo', kind: 'avatar', name: 'Cavalo âmbar', description: 'Para quem gosta de saltos.', price: 40 },
  { id: 'avatar.dama', kind: 'avatar', name: 'Dama coral', description: 'Elegância no centro.', price: 70 },
  { id: 'avatar.bispo', kind: 'avatar', name: 'Bispo jade', description: 'Diagonais longas.', price: 90 },
  // Pessoas
  { id: 'avatar.p-bia', kind: 'avatar', name: 'Bia', description: 'Sardas, brincos e muita vontade de jogar.', price: 0 },
  { id: 'avatar.p-caio', kind: 'avatar', name: 'Caio', description: 'Cabelo volumoso e cabeça fria.', price: 0 },
  { id: 'avatar.p-iara', kind: 'avatar', name: 'Iara', description: 'Faixa no cabelo e foco total.', price: 50 },
  { id: 'avatar.p-teo', kind: 'avatar', name: 'Téo', description: 'Cachos ruivos e óculos de quem estuda aberturas.', price: 50 },
  { id: 'avatar.p-mei', kind: 'avatar', name: 'Mei', description: 'Rabo de cavalo e lances rápidos.', price: 60 },
  { id: 'avatar.p-joao', kind: 'avatar', name: 'João', description: 'Boné vermelho, joga no ônibus.', price: 60 },
  { id: 'avatar.p-rafa', kind: 'avatar', name: 'Rafa', description: 'Barba cheia e paciência de sobra.', price: 70 },
  { id: 'avatar.p-lurdes', kind: 'avatar', name: 'Dona Lurdes', description: 'Óculos, coque e anos de experiência.', price: 70 },
  // Treinadores (desbloqueados vencendo cada um)
  { id: 'avatar.t-lia', kind: 'avatar', name: 'Lia (treinadora)', description: 'Monitora do clube.', price: 0, unlock: { kind: 'beatTrainer', level: 1, hint: 'Vença a Lia (IA nível 1)' } },
  { id: 'avatar.t-bento', kind: 'avatar', name: 'Seu Bento (treinador)', description: 'Jogador da praça.', price: 0, unlock: { kind: 'beatTrainer', level: 2, hint: 'Vença o Seu Bento (IA nível 2)' } },
  { id: 'avatar.t-odete', kind: 'avatar', name: 'Prof.ª Odete (treinadora)', description: 'Professora de estratégia.', price: 0, unlock: { kind: 'beatTrainer', level: 3, hint: 'Vença a Prof.ª Odete (IA nível 3)' } },
  { id: 'avatar.t-ravi', kind: 'avatar', name: 'Mestre Ravi (treinador)', description: 'Mestre do clube.', price: 0, unlock: { kind: 'beatTrainer', level: 4, hint: 'Vença o Mestre Ravi (IA nível 4)' } },
];

export const DEFAULT_EQUIPPED: Record<ItemKind, string> = {
  pieces: 'pieces.facetado',
  board: 'board.pergaminho',
  moveFx: 'move.deslize',
  captureFx: 'capture.poeira',
  forkFx: 'fork.linhas',
  mateFx: 'mate.coroa',
  frame: 'frame.simples',
  avatar: 'avatar.torre',
};

export function getItem(id: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.id === id);
}

/** Gratuito para todos: preço zero e sem conquista exigida. */
export function isFreeItem(item: CatalogItem): boolean {
  return item.price === 0 && !item.unlock;
}

export const FREE_ITEM_IDS = CATALOG.filter(isFreeItem).map((i) => i.id);

export function trainerAvatarForLevel(level: number): CatalogItem | undefined {
  return CATALOG.find((i) => i.unlock?.kind === 'beatTrainer' && i.unlock.level === level);
}
