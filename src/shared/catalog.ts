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
  unlock?: { kind: 'beatTrainer'; level: number; hint: string } | { kind: 'seasonPass'; seasonId: string; hint: string };
  /** Pacote temático do qual o item faz parte (também pode ser comprado sozinho). */
  bundle?: string;
}

/**
 * Pacote temático: vários itens com desconto. O preço é calculado só sobre os
 * itens que a pessoa ainda não tem — e é o SERVIDOR que calcula na compra.
 */
export interface Bundle {
  id: string;
  name: string;
  description: string;
  /** Desconto sobre a soma dos itens que faltam (0.25 = 25%). */
  discount: number;
  items: string[];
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
  { id: 'pieces.obsidiana', kind: 'pieces', name: 'Obsidiana', description: 'Rocha vulcânica com rachaduras de lava que pulsam. Pacote Vulcão.', price: 260, bundle: 'bundle.vulcao' },
  { id: 'pieces.corte', kind: 'pieces', name: 'Corte Real', description: 'Cada peça é o que o nome diz: soldado, torre de castelo, cavaleiro, bispo, rainha e rei. Pacote Corte Real.', price: 300, bundle: 'bundle.corte' },
  { id: 'pieces.gelo', kind: 'pieces', name: 'Gelo', description: 'Gelo cristalino com brilhos que cintilam. Pacote Inverno.', price: 240, bundle: 'bundle.inverno' },
  { id: 'pieces.mar', kind: 'pieces', name: 'Fundo do Mar', description: 'Peixinho, farol, cavalo-marinho, água-viva, sereia e polvo coroado. Pacote Fundo do Mar.', price: 300, bundle: 'bundle.mar' },
  { id: 'pieces.musgo', kind: 'pieces', name: 'Musgo', description: 'Casca de árvore coberta de musgo, com uma folhinha que balança. Pacote Floresta.', price: 240, bundle: 'bundle.floresta' },
  { id: 'pieces.farao', kind: 'pieces', name: 'Faraó', description: 'Ouro contra lápis-lazúli, com faixas gravadas e uma joia. Pacote Faraó.', price: 260, bundle: 'bundle.farao' },
  { id: 'pieces.porcelana', kind: 'pieces', name: 'Porcelana', description: 'Porcelana pintada de azul contra laca preta com flores de cerejeira. Pacote Sakura.', price: 250, bundle: 'bundle.sakura' },
  { id: 'pieces.assombrado', kind: 'pieces', name: 'Assombrado', description: 'Abóbora, torre torta, gato, fantasma, bruxa e vampiro. Pacote Mansão Assombrada.', price: 300, bundle: 'bundle.assombrado' },
  { id: 'pieces.armadura', kind: 'pieces', name: 'Armadura', description: 'Aço polido contra ferro escurecido, com rebites, viseira e brasão. Pacote Medieval.', price: 270, bundle: 'bundle.medieval' },

  // Tabuleiros
  { id: 'board.classico', kind: 'board', name: 'Verde clássico', description: 'Verde e branco, o tabuleiro de torneio. Padrão.', price: 0 },
  { id: 'board.pergaminho', kind: 'board', name: 'Pergaminho', description: 'Creme e nogueira.', price: 0 },
  { id: 'board.contraste', kind: 'board', name: 'Alto contraste', description: 'Máxima legibilidade. Sempre gratuito.', price: 0 },
  { id: 'board.jade', kind: 'board', name: 'Jade', description: 'Verdes serenos de pedra polida.', price: 100 },
  { id: 'board.cobre', kind: 'board', name: 'Noite de cobre', description: 'Cobre envelhecido e azul-petróleo.', price: 140 },
  { id: 'board.mare', kind: 'board', name: 'Maré baixa', description: 'Areia molhada e azul profundo.', price: 180 },
  { id: 'board.magma', kind: 'board', name: 'Campo de magma', description: 'Basalto rachado sobre um rio de lava que brilha e se move. Pacote Vulcão.', price: 220, bundle: 'bundle.vulcao' },
  { id: 'board.salao', kind: 'board', name: 'Salão do trono', description: 'Mármore claro e veludo vermelho com filete dourado. Pacote Corte Real.', price: 200, bundle: 'bundle.corte' },
  { id: 'board.gelo', kind: 'board', name: 'Lago congelado', description: 'Gelo rachado e neve caindo devagar. Pacote Inverno.', price: 200, bundle: 'bundle.inverno' },
  { id: 'board.recife', kind: 'board', name: 'Recife', description: 'Areia ondulada e água azul com luz dançando. Pacote Fundo do Mar.', price: 200, bundle: 'bundle.mar' },
  { id: 'board.clareira', kind: 'board', name: 'Clareira', description: 'Grama e musgo, com vaga-lumes piscando. Pacote Floresta.', price: 200, bundle: 'bundle.floresta' },
  { id: 'board.deserto', kind: 'board', name: 'Templo do deserto', description: 'Arenito e lápis-lazúli com hieróglifos, sob o calor que tremula. Pacote Faraó.', price: 210, bundle: 'bundle.farao' },
  { id: 'board.jardim', kind: 'board', name: 'Jardim de cerejeiras', description: 'Papel de arroz e madeira rosada, com pétalas ao vento. Pacote Sakura.', price: 200, bundle: 'bundle.sakura' },
  { id: 'board.mansao', kind: 'board', name: 'Mansão', description: 'Pedra fria e piso roxo, com névoa passando. Pacote Mansão Assombrada.', price: 210, bundle: 'bundle.assombrado' },
  { id: 'board.castelo', kind: 'board', name: 'Pátio do castelo', description: 'Lajes de pedra iluminadas por tochas. Pacote Medieval.', price: 210, bundle: 'bundle.medieval' },

  // Movimento
  { id: 'move.deslize', kind: 'moveFx', name: 'Deslize', description: 'A peça desliza até a casa. Padrão.', price: 0 },
  { id: 'move.rastro', kind: 'moveFx', name: 'Rastro de luz', description: 'Um rastro breve marca o caminho.', price: 80 },
  { id: 'move.salto', kind: 'moveFx', name: 'Salto', description: 'A peça pula em arco até a casa e levanta poeira ao pousar.', price: 100 },
  { id: 'move.cometa', kind: 'moveFx', name: 'Cometa', description: 'Um brilho cruza o caminho com cauda e faíscas.', price: 110 },
  { id: 'move.eco', kind: 'moveFx', name: 'Eco', description: 'Cópias translúcidas da peça ficam pelo caminho.', price: 120 },
  { id: 'move.ondas', kind: 'moveFx', name: 'Ondas', description: 'A peça pousa como uma gota d\'água, com ondulações.', price: 130 },
  { id: 'move.fogo', kind: 'moveFx', name: 'Rastro de fogo', description: 'Chamas sobem pelo caminho da peça.', price: 150 },
  { id: 'move.teleporte', kind: 'moveFx', name: 'Teleporte', description: 'A peça some num anel e se materializa no destino.', price: 180 },
  { id: 'move.lava', kind: 'moveFx', name: 'Rastro de lava', description: 'A peça deixa um filete de lava que esfria e solta brasas. Pacote Vulcão.', price: 160, bundle: 'bundle.vulcao' },
  { id: 'move.tapete', kind: 'moveFx', name: 'Tapete vermelho', description: 'Um tapete vermelho se desenrola pelo caminho da peça. Pacote Corte Real.', price: 150, bundle: 'bundle.corte' },
  { id: 'move.patins', kind: 'moveFx', name: 'Patinação', description: 'A peça desliza deixando um risco de gelo e flocos. Pacote Inverno.', price: 150, bundle: 'bundle.inverno' },
  { id: 'move.bolhas', kind: 'moveFx', name: 'Bolhas', description: 'Bolhas sobem pelo caminho da peça. Pacote Fundo do Mar.', price: 140, bundle: 'bundle.mar' },
  { id: 'move.folhas', kind: 'moveFx', name: 'Folhas ao vento', description: 'Folhas caem pelo caminho da peça. Pacote Floresta.', price: 140, bundle: 'bundle.floresta' },
  { id: 'move.areia', kind: 'moveFx', name: 'Rastro de areia', description: 'O vento leva a areia que a peça deixa para trás. Pacote Faraó.', price: 150, bundle: 'bundle.farao' },
  { id: 'move.pincel', kind: 'moveFx', name: 'Trilha de pétalas', description: 'Umas poucas pétalas de cerejeira formam um rastro atrás da peça. Pacote Sakura.', price: 150, bundle: 'bundle.sakura' },
  { id: 'move.morcegos', kind: 'moveFx', name: 'Morcegos', description: 'Morcegos voam junto com a peça. Pacote Mansão Assombrada.', price: 160, bundle: 'bundle.assombrado' },
  { id: 'move.cascos', kind: 'moveFx', name: 'Ferraduras', description: 'A peça deixa marcas de ferradura e poeira pelo caminho. Pacote Medieval.', price: 150, bundle: 'bundle.medieval' },

  // Captura
  { id: 'capture.poeira', kind: 'captureFx', name: 'Poeira', description: 'Um sopro discreto na captura. Padrão.', price: 0 },
  { id: 'capture.faisca', kind: 'captureFx', name: 'Faísca', description: 'Pequenas faíscas douradas.', price: 90 },
  { id: 'capture.petalas', kind: 'captureFx', name: 'Pétalas', description: 'Pétalas que somem rapidamente.', price: 110 },
  { id: 'capture.estilhacos', kind: 'captureFx', name: 'Estilhaços', description: 'A peça capturada racha e se parte em cacos que voam.', price: 150 },
  { id: 'capture.portal', kind: 'captureFx', name: 'Portal', description: 'Um redemoinho aparece e suga a peça capturada.', price: 160 },
  { id: 'capture.nocaute', kind: 'captureFx', name: 'Nocaute', description: 'POW! A peça capturada sai voando do tabuleiro, girando.', price: 170 },
  { id: 'capture.raio', kind: 'captureFx', name: 'Raio', description: 'Um raio cai na casa e a peça vira fumaça.', price: 190 },
  { id: 'capture.pixels', kind: 'captureFx', name: 'Desintegração', description: 'A peça se desfaz em pedacinhos levados pelo vento.', price: 210 },
  { id: 'capture.erupcao', kind: 'captureFx', name: 'Erupção', description: 'A casa racha, a lava sobe e a peça capturada afunda entre respingos. Pacote Vulcão.', price: 200, bundle: 'bundle.vulcao' },
  { id: 'capture.alcapao', kind: 'captureFx', name: 'Alçapão', description: 'Um alçapão se abre e a peça capturada cai na masmorra. Pacote Corte Real.', price: 180, bundle: 'bundle.corte' },
  { id: 'capture.congelar', kind: 'captureFx', name: 'Congelar', description: 'A peça capturada vira um bloco de gelo e se estilhaça. Pacote Inverno.', price: 190, bundle: 'bundle.inverno' },
  { id: 'capture.concha', kind: 'captureFx', name: 'Ostra gigante', description: 'Uma ostra se abre, engole a peça e mostra uma pérola. Pacote Fundo do Mar.', price: 190, bundle: 'bundle.mar' },
  { id: 'capture.vinhas', kind: 'captureFx', name: 'Vinhas', description: 'Vinhas enrolam a peça capturada e a puxam para a terra. Pacote Floresta.', price: 190, bundle: 'bundle.floresta' },
  { id: 'capture.areia', kind: 'captureFx', name: 'Areia movediça', description: 'Um redemoinho de areia engole a peça girando. Pacote Faraó.', price: 200, bundle: 'bundle.farao' },
  { id: 'capture.grou', kind: 'captureFx', name: 'Grou de papel', description: 'A peça se dobra num grou de papel que sai voando. Pacote Sakura.', price: 200, bundle: 'bundle.sakura' },
  { id: 'capture.alma', kind: 'captureFx', name: 'Alma penada', description: 'O fantasma da peça sai flutuando. Pacote Mansão Assombrada.', price: 200, bundle: 'bundle.assombrado' },
  { id: 'capture.catapulta', kind: 'captureFx', name: 'Catapulta', description: 'Uma pedra de catapulta cai do céu e esmaga a peça capturada. Pacote Medieval.', price: 210, bundle: 'bundle.medieval' },

  // Xeque-mate
  { id: 'fork.linhas', kind: 'forkFx', name: 'Linhas douradas', description: 'Linhas tracejadas ligam a peça aos alvos. Padrão.', price: 0 },
  { id: 'fork.miras', kind: 'forkFx', name: 'Miras', description: 'Miras giram e travam em cada peça atacada.', price: 100 },
  { id: 'fork.correntes', kind: 'forkFx', name: 'Correntes', description: 'Correntes se estendem e cadeados prendem os alvos.', price: 130 },
  { id: 'fork.choque', kind: 'forkFx', name: 'Onda de choque', description: 'Ondas saem da peça e os alvos tremem.', price: 140 },
  { id: 'fork.raios', kind: 'forkFx', name: 'Raios', description: 'Raios elétricos acertam cada peça atacada.', price: 170 },
  { id: 'fork.talher', kind: 'forkFx', name: 'Garfo de mesa', description: 'Um garfo de verdade aparece e aponta para os alvos.', price: 190 },
  { id: 'fork.fissuras', kind: 'forkFx', name: 'Fissuras de lava', description: 'Rachaduras incandescentes correm pelo chão até cada alvo. Pacote Vulcão.', price: 170, bundle: 'bundle.vulcao' },
  { id: 'fork.arautos', kind: 'forkFx', name: 'Arautos', description: 'Trombetas tocam e as notas voam até as peças atacadas. Pacote Corte Real.', price: 160, bundle: 'bundle.corte' },
  { id: 'fork.gelido', kind: 'forkFx', name: 'Rajada gélida', description: 'Vento gelado e flocos voam até cada alvo. Pacote Inverno.', price: 160, bundle: 'bundle.inverno' },
  { id: 'fork.tentaculos', kind: 'forkFx', name: 'Tentáculos', description: 'Tentáculos se esticam e agarram as peças atacadas. Pacote Fundo do Mar.', price: 170, bundle: 'bundle.mar' },
  { id: 'fork.raizes', kind: 'forkFx', name: 'Raízes', description: 'Raízes correm pelo chão e brotam em cada alvo. Pacote Floresta.', price: 160, bundle: 'bundle.floresta' },
  { id: 'fork.escaravelhos', kind: 'forkFx', name: 'Escaravelhos', description: 'Escaravelhos correm até as peças atacadas. Pacote Faraó.', price: 170, bundle: 'bundle.farao' },
  { id: 'fork.lanternas', kind: 'forkFx', name: 'Lanternas', description: 'Lanternas de papel flutuam até cada alvo e acendem. Pacote Sakura.', price: 170, bundle: 'bundle.sakura' },
  { id: 'fork.teia', kind: 'forkFx', name: 'Teia de aranha', description: 'Fios de teia prendem os alvos e uma aranha desce em cada um. Pacote Mansão Assombrada.', price: 170, bundle: 'bundle.assombrado' },
  { id: 'fork.flechas', kind: 'forkFx', name: 'Chuva de flechas', description: 'Uma saraivada de flechas voa em arco até cada alvo. Pacote Medieval.', price: 170, bundle: 'bundle.medieval' },

  { id: 'mate.coroa', kind: 'mateFx', name: 'Coroa caída', description: 'O rei derrotado tomba. Padrão.', price: 0 },
  { id: 'mate.eclipse', kind: 'mateFx', name: 'Eclipse', description: 'Uma sombra cobre o rei derrotado.', price: 160 },
  { id: 'mate.coroa-voadora', kind: 'mateFx', name: 'Coroa voadora', description: 'A coroa do rei salta, gira no ar e quica no tabuleiro.', price: 140 },
  { id: 'mate.bandeira', kind: 'mateFx', name: 'Bandeira branca', description: 'O rei ergue uma bandeirinha branca e pede arrego.', price: 150 },
  { id: 'mate.confete', kind: 'mateFx', name: 'Confete', description: 'Explosão de confete nas cores do vencedor.', price: 180 },
  { id: 'mate.terremoto', kind: 'mateFx', name: 'Terremoto', description: 'O tabuleiro treme, racha e o rei afunda.', price: 220 },
  { id: 'mate.buraco-negro', kind: 'mateFx', name: 'Buraco negro', description: 'Um vórtice escuro se abre e suga o rei.', price: 250 },
  { id: 'mate.vulcao', kind: 'mateFx', name: 'Vulcão', description: 'O tabuleiro esquenta, o rei afunda na lava e um vulcão entra em erupção. Pacote Vulcão.', price: 240, bundle: 'bundle.vulcao' },
  { id: 'mate.fanfarra', kind: 'mateFx', name: 'Fanfarra', description: 'Trombetas e estandartes saúdam o vencedor; o rei derrotado se curva. Pacote Corte Real.', price: 220, bundle: 'bundle.corte' },
  { id: 'mate.nevasca', kind: 'mateFx', name: 'Nevasca', description: 'Neve cai sobre o tabuleiro e o rei congela num bloco de gelo. Pacote Inverno.', price: 220, bundle: 'bundle.inverno' },
  { id: 'mate.naufragio', kind: 'mateFx', name: 'Naufrágio', description: 'Uma onda passa, o rei afunda entre bolhas e uma âncora desce. Pacote Fundo do Mar.', price: 230, bundle: 'bundle.mar' },
  { id: 'mate.bosque', kind: 'mateFx', name: 'Bosque', description: 'Vinhas e cogumelos tomam o rei, entre vaga-lumes. Pacote Floresta.', price: 220, bundle: 'bundle.floresta' },
  { id: 'mate.mumia', kind: 'mateFx', name: 'Múmia', description: 'Uma tempestade de areia passa e o rei vira múmia. Pacote Faraó.', price: 240, bundle: 'bundle.farao' },
  { id: 'mate.sakura', kind: 'mateFx', name: 'Lua e cerejeira', description: 'A lua nasce, o gongo soa, pétalas caem e o rei vira pedra. Pacote Sakura.', price: 230, bundle: 'bundle.sakura' },
  { id: 'mate.lapide', kind: 'mateFx', name: 'Lápide', description: 'Lua cheia, revoada de morcegos e uma lápide no lugar do rei. Pacote Mansão Assombrada.', price: 240, bundle: 'bundle.assombrado' },
  { id: 'mate.cerco', kind: 'mateFx', name: 'Cerco', description: 'A grade do castelo despenca sobre o rei derrotado. Pacote Medieval.', price: 240, bundle: 'bundle.medieval' },

  // Molduras
  { id: 'frame.simples', kind: 'frame', name: 'Simples', description: 'Moldura discreta. Padrão.', price: 0 },
  { id: 'frame.louro', kind: 'frame', name: 'Ramo dourado', description: 'Anel dourado em dois tons.', price: 60 },
  { id: 'frame.astro', kind: 'frame', name: 'Órbita', description: 'Anel com pequenos astros.', price: 90 },
  { id: 'frame.temporada-1', kind: 'frame', name: 'Coroa da Temporada 1', description: 'Anel de louros dourados com uma gema âmbar. Exclusivo do Passe da Temporada 1.', price: 0, unlock: { kind: 'seasonPass', seasonId: 't1', hint: 'Exclusivo do Passe da Temporada 1' } },
  { id: 'frame.magma', kind: 'frame', name: 'Anel de magma', description: 'Um anel de lava que pulsa. Pacote Vulcão.', price: 110, bundle: 'bundle.vulcao' },
  { id: 'frame.real', kind: 'frame', name: 'Moldura real', description: 'Ouro e pedras preciosas. Pacote Corte Real.', price: 100, bundle: 'bundle.corte' },
  { id: 'frame.gelo', kind: 'frame', name: 'Anel de gelo', description: 'Gelo azulado com brilho frio. Pacote Inverno.', price: 100, bundle: 'bundle.inverno' },
  { id: 'frame.bolhas', kind: 'frame', name: 'Maré', description: 'Anel de água-marinha que respira. Pacote Fundo do Mar.', price: 100, bundle: 'bundle.mar' },
  { id: 'frame.folhas', kind: 'frame', name: 'Coroa de folhas', description: 'Um anel verde de folhas. Pacote Floresta.', price: 100, bundle: 'bundle.floresta' },
  { id: 'frame.farao', kind: 'frame', name: 'Colar do faraó', description: 'Faixas de ouro e lápis-lazúli. Pacote Faraó.', price: 110, bundle: 'bundle.farao' },
  { id: 'frame.sakura', kind: 'frame', name: 'Flor de cerejeira', description: 'Anel rosado com brilho suave. Pacote Sakura.', price: 100, bundle: 'bundle.sakura' },
  { id: 'frame.assombrado', kind: 'frame', name: 'Aura fantasma', description: 'Uma aura verde que tremula. Pacote Mansão Assombrada.', price: 110, bundle: 'bundle.assombrado' },
  { id: 'frame.escudo', kind: 'frame', name: 'Escudo de ferro', description: 'Ferro, ouro e o vermelho do brasão. Pacote Medieval.', price: 110, bundle: 'bundle.medieval' },

  // Avatares
  { id: 'avatar.torre', kind: 'avatar', name: 'Torre índigo', description: 'Avatar padrão.', price: 0 },
  { id: 'avatar.cavalo', kind: 'avatar', name: 'Cavalo âmbar', description: 'Para quem gosta de saltos.', price: 40 },
  { id: 'avatar.dama', kind: 'avatar', name: 'Dama coral', description: 'Elegância no centro.', price: 70 },
  { id: 'avatar.bispo', kind: 'avatar', name: 'Bispo jade', description: 'Diagonais longas.', price: 90 },
  { id: 'avatar.vulcao', kind: 'avatar', name: 'Rei de obsidiana', description: 'O rei vulcânico sobre um fundo de lava. Pacote Vulcão.', price: 90, bundle: 'bundle.vulcao' },
  { id: 'avatar.rei', kind: 'avatar', name: 'Rei da Corte', description: 'O rei da Corte Real em seu salão. Pacote Corte Real.', price: 90, bundle: 'bundle.corte' },
  { id: 'avatar.gelo', kind: 'avatar', name: 'Rei de gelo', description: 'O rei de gelo numa noite de neve. Pacote Inverno.', price: 90, bundle: 'bundle.inverno' },
  { id: 'avatar.polvo', kind: 'avatar', name: 'Polvo rei', description: 'O polvo coroado no seu recife. Pacote Fundo do Mar.', price: 90, bundle: 'bundle.mar' },
  { id: 'avatar.floresta', kind: 'avatar', name: 'Rei do bosque', description: 'O rei de musgo numa clareira. Pacote Floresta.', price: 90, bundle: 'bundle.floresta' },
  { id: 'avatar.farao', kind: 'avatar', name: 'Faraó', description: 'O rei dourado sob o sol do deserto. Pacote Faraó.', price: 90, bundle: 'bundle.farao' },
  { id: 'avatar.sakura', kind: 'avatar', name: 'Dama de laca', description: 'A dama de porcelana entre as cerejeiras. Pacote Sakura.', price: 90, bundle: 'bundle.sakura' },
  { id: 'avatar.vampiro', kind: 'avatar', name: 'Vampiro', description: 'O vampiro da mansão numa noite de lua. Pacote Mansão Assombrada.', price: 90, bundle: 'bundle.assombrado' },
  { id: 'avatar.cavaleiro', kind: 'avatar', name: 'Rei de armadura', description: 'O rei de armadura diante do brasão. Pacote Medieval.', price: 90, bundle: 'bundle.medieval' },
  // Pessoas
  { id: 'avatar.p-bia', kind: 'avatar', name: 'Bia', description: 'Sardas, brincos e muita vontade de jogar.', price: 0 },
  { id: 'avatar.p-caio', kind: 'avatar', name: 'Caio', description: 'Cabelo volumoso e cabeça fria.', price: 0 },
  { id: 'avatar.p-iara', kind: 'avatar', name: 'Iara', description: 'Faixa no cabelo e foco total.', price: 50 },
  { id: 'avatar.p-teo', kind: 'avatar', name: 'Téo', description: 'Cachos ruivos e óculos de quem estuda aberturas.', price: 50 },
  { id: 'avatar.p-mei', kind: 'avatar', name: 'Mei', description: 'Rabo de cavalo e lances rápidos.', price: 60 },
  { id: 'avatar.p-joao', kind: 'avatar', name: 'João', description: 'Boné vermelho, joga no ônibus.', price: 60 },
  { id: 'avatar.p-rafa', kind: 'avatar', name: 'Rafa', description: 'Barba cheia e paciência de sobra.', price: 70 },
  { id: 'avatar.p-lurdes', kind: 'avatar', name: 'Dona Lurdes', description: 'Óculos, coque e anos de experiência.', price: 70 },
  // Treinadores da área de Treino (gratuitos para todos)
  { id: 'avatar.t-lia', kind: 'avatar', name: 'Lia (treinadora)', description: 'Monitora do clube.', price: 0 },
  { id: 'avatar.t-bento', kind: 'avatar', name: 'Seu Bento (treinador)', description: 'Jogador da praça.', price: 0 },
  { id: 'avatar.t-odete', kind: 'avatar', name: 'Prof.ª Odete (treinadora)', description: 'Professora de estratégia.', price: 0 },
  { id: 'avatar.t-ravi', kind: 'avatar', name: 'Mestre Ravi (treinador)', description: 'Mestre do clube.', price: 0 },
  // Robôs da IA (troféus: desbloqueados vencendo cada um)
  { id: 'avatar.bot-1', kind: 'avatar', name: 'Bit (robô)', description: 'IA nível 1, sempre sorrindo.', price: 0, unlock: { kind: 'beatTrainer', level: 1, hint: 'Vença o Bit (IA nível 1)' } },
  { id: 'avatar.bot-2', kind: 'avatar', name: 'Chip (robô)', description: 'IA nível 2, curioso.', price: 0, unlock: { kind: 'beatTrainer', level: 2, hint: 'Vença o Chip (IA nível 2)' } },
  { id: 'avatar.bot-3', kind: 'avatar', name: 'Volt (robô)', description: 'IA nível 3, estrategista.', price: 0, unlock: { kind: 'beatTrainer', level: 3, hint: 'Vença o Volt (IA nível 3)' } },
  { id: 'avatar.bot-4', kind: 'avatar', name: 'Ômega (robô)', description: 'IA nível 4, nada de sorrisos.', price: 0, unlock: { kind: 'beatTrainer', level: 4, hint: 'Vença o Ômega (IA nível 4)' } },
];

export const DEFAULT_EQUIPPED: Record<ItemKind, string> = {
  pieces: 'pieces.facetado',
  board: 'board.classico',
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

/** Avatar-troféu do robô de cada nível (vencê-lo desbloqueia). */
export function trainerAvatarForLevel(level: number): CatalogItem | undefined {
  return CATALOG.find((i) => i.unlock?.kind === 'beatTrainer' && i.unlock.level === level);
}

export const BUNDLES: Bundle[] = [
  {
    id: 'bundle.vulcao',
    name: 'Pacote Vulcão',
    description: 'Peças de obsidiana, tabuleiro de magma, rastro de lava, erupção na captura, fissuras no garfo, vulcão no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.vulcao').map((i) => i.id),
  },
  {
    id: 'bundle.corte',
    name: 'Pacote Corte Real',
    description: 'Peças que são literalmente o que o nome diz, salão do trono, tapete vermelho, alçapão, arautos, fanfarra, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.corte').map((i) => i.id),
  },
  {
    id: 'bundle.inverno',
    name: 'Pacote Inverno',
    description: 'Peças de gelo, lago congelado com neve, patinação, congelar na captura, rajada gélida no garfo, nevasca no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.inverno').map((i) => i.id),
  },
  {
    id: 'bundle.mar',
    name: 'Pacote Fundo do Mar',
    description: 'Peixinho, farol, cavalo-marinho, água-viva, sereia e polvo rei; recife, bolhas, ostra gigante, tentáculos, naufrágio, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.mar').map((i) => i.id),
  },
  {
    id: 'bundle.floresta',
    name: 'Pacote Floresta',
    description: 'Peças de musgo, clareira com vaga-lumes, folhas ao vento, vinhas na captura, raízes no garfo, bosque no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.floresta').map((i) => i.id),
  },
  {
    id: 'bundle.farao',
    name: 'Pacote Faraó',
    description: 'Peças de ouro e lápis-lazúli, templo do deserto, rastro de areia, areia movediça, escaravelhos, múmia no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.farao').map((i) => i.id),
  },
  {
    id: 'bundle.sakura',
    name: 'Pacote Sakura',
    description: 'Peças de porcelana, jardim de cerejeiras, trilha de pétalas, grou de papel, lanternas, lua e cerejeira no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.sakura').map((i) => i.id),
  },
  {
    id: 'bundle.assombrado',
    name: 'Pacote Mansão Assombrada',
    description: 'Abóbora, torre torta, gato, fantasma, bruxa e vampiro; mansão com névoa, morcegos, alma penada, teia, lápide, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.assombrado').map((i) => i.id),
  },
  {
    id: 'bundle.medieval',
    name: 'Pacote Medieval',
    description: 'Peças de armadura, pátio do castelo com tochas, ferraduras, catapulta, chuva de flechas, cerco no xeque-mate, moldura e avatar.',
    discount: 0.25,
    items: CATALOG.filter((i) => i.bundle === 'bundle.medieval').map((i) => i.id),
  },
];

export function getBundle(id: string): Bundle | undefined {
  return BUNDLES.find((b) => b.id === id);
}

/** Preço do pacote para quem já tem alguns itens: desconto só sobre o que falta. */
export function bundleQuote(bundle: Bundle, owned: Iterable<string>) {
  const have = new Set(owned);
  const missing = bundle.items.map((id) => getItem(id)!).filter((i) => !isFreeItem(i) && !have.has(i.id));
  const full = missing.reduce((sum, i) => sum + i.price, 0);
  const price = Math.round((full * (1 - bundle.discount)) / 5) * 5;
  return { missing, full, price };
}
