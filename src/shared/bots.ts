/**
 * Adversários da IA: robôs, um por nível. Quanto mais forte o nível, mais
 * sério o robô. A força de jogo é a da IA do nível; o robô é só o rosto.
 */
export interface Bot {
  level: 1 | 2 | 3 | 4;
  name: string;
}

export const BOTS: Bot[] = [
  { level: 1, name: 'Bit' },
  { level: 2, name: 'Chip' },
  { level: 3, name: 'Volt' },
  { level: 4, name: 'Ômega' },
];

export function botForLevel(level: number): Bot {
  return BOTS.find((b) => b.level === level) ?? BOTS[0];
}
