/**
 * Treinadores: personagens originais que dão rosto a cada nível da IA e
 * comentam o treino. A força de jogo continua sendo a da IA simples do nível
 * — o personagem é só apresentação.
 *
 * Vencer um treinador desbloqueia o avatar dele (registrado pelo servidor).
 */
export interface Trainer {
  id: string;
  name: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  avatarItemId: string;
  bio: string;
  lines: {
    start: string[];
    trainerWins: string[];
    playerWins: string[];
    draw: string[];
    correct: string[];
    wrong: string[];
  };
}

export const TRAINERS: Trainer[] = [
  {
    id: 'lia',
    name: 'Lia',
    title: 'Monitora do clube',
    level: 1,
    avatarItemId: 'avatar.t-lia',
    bio: 'Dá aula para iniciantes aos sábados e ainda deixa uma peça escapar de vez em quando.',
    lines: {
      start: ['Vamos com calma, eu também erro bastante!', 'Bora jogar! Sem pressão, tá?'],
      trainerWins: ['Opa, essa saiu! Bora outra?', 'Ganhei essa, mas você estava quase lá.'],
      playerWins: ['Boa! Você me pegou direitinho.', 'Mandou bem! Já pode passar para o Seu Bento.'],
      draw: ['Empate! Ninguém sai triste.'],
      correct: ['Isso aí!', 'Boa, era esse mesmo!', 'Viu só? Você enxergou!'],
      wrong: ['Quase! Olha de novo com calma.', 'Hmm, não foi dessa vez. Tenta outra ideia?'],
    },
  },
  {
    id: 'bento',
    name: 'Seu Bento',
    title: 'Jogador da praça',
    level: 2,
    avatarItemId: 'avatar.t-bento',
    bio: 'Joga todas as tardes no banco da praça. Adora uma captura e não perdoa peça solta.',
    lines: {
      start: ['Na praça a gente joga rápido, hein.', 'Peça solta é peça minha, já aviso.'],
      trainerWins: ['Na praça é assim: ganha quem erra por último.', 'Essa foi minha. Amanhã tem mais.'],
      playerWins: ['Rapaz… você joga direitinho!', 'Me pegou. Vou contar lá na praça.'],
      draw: ['Empate honesto. Aperta aqui.'],
      correct: ['Isso! Lance de quem sabe.', 'Olha só, enxergou rápido.'],
      wrong: ['Não, não… olha o tabuleiro inteiro de novo.', 'Pensou rápido demais. Respira.'],
    },
  },
  {
    id: 'odete',
    name: 'Prof.ª Odete',
    title: 'Professora de estratégia',
    level: 3,
    avatarItemId: 'avatar.t-odete',
    bio: 'Ensina xadrez há trinta anos. Sempre pergunta: “qual é o plano?”.',
    lines: {
      start: ['Antes de cada lance, pergunte: qual é o plano?', 'Desenvolva as peças e cuide do seu rei.'],
      trainerWins: ['Boa luta. Que tal rever a partida com calma?', 'Boa partida. Na próxima, pense no plano antes de cada lance.'],
      playerWins: ['Excelente. Você jogou com propósito.', 'Muito bem! Estudou, hein?'],
      draw: ['Um empate bem disputado. Gostei.'],
      correct: ['Correto. Percebe por que funciona?', 'Muito bem, lance preciso.'],
      wrong: ['Ainda não é esse. Antes de mover, procure xeques, capturas e ameaças.', 'Pense nas respostas do adversário antes.'],
    },
  },
  {
    id: 'ravi',
    name: 'Mestre Ravi',
    title: 'Mestre do clube',
    level: 4,
    avatarItemId: 'avatar.t-ravi',
    bio: 'Campeão do clube por seis anos. Calcula com calma e confere cada troca.',
    lines: {
      start: ['Mostre o que você aprendeu.', 'Respeito o adversário. Vou jogar sério.'],
      trainerWins: ['Bom esforço. Confira as trocas antes de capturar.', 'Você chegou perto. Treine mais táticas.'],
      playerWins: ['Impressionante. Você mereceu.', 'Vitória limpa. Parabéns.'],
      draw: ['Empate contra mim já é um ótimo resultado.'],
      correct: ['Preciso.', 'Exato. Esse é o lance.'],
      wrong: ['Não. Calcule a resposta do adversário.', 'Ainda não. Procure o lance forçado.'],
    },
  },
];

export function trainerForLevel(level: number): Trainer {
  return TRAINERS.find((t) => t.level === level) ?? TRAINERS[0];
}

export function getTrainer(id: string): Trainer | undefined {
  return TRAINERS.find((t) => t.id === id);
}

export function pickLine(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? '';
}
