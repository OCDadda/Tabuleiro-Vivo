/**
 * Cores do tabuleiro 3D a partir do tabuleiro equipado em Personalizar.
 * As casas mantêm o acabamento de pedra polida com veios, só que nas cores
 * do tema; as escuras puxam para o preto para o clima da cena não se perder.
 * O acento (luz de contorno, fio da base, brilho da onda) combina com o tema.
 */
import { Color } from 'three';

export interface BoardPalette {
  light: string;
  dark: string;
  accent: string;
}

const P: Record<string, BoardPalette> = {
  'board.pergaminho': { light: '#efe2c6', dark: '#a9805a', accent: '#ffb547' },
  'board.classico': { light: '#eeeed2', dark: '#769656', accent: '#c6ee7a' },
  'board.contraste': { light: '#f4f4f4', dark: '#1f4e79', accent: '#6fb7ff' },
  'board.jade': { light: '#e3efe4', dark: '#5f9a80', accent: '#7fe0b0' },
  'board.cobre': { light: '#ebcba6', dark: '#2f5a63', accent: '#ff9b54' },
  'board.mare': { light: '#e8ddc7', dark: '#3e608d', accent: '#7fb4ff' },
  'board.magma': { light: '#cdb49b', dark: '#2b1916', accent: '#ff6a2a' },
  'board.salao': { light: '#f1ece4', dark: '#8e2430', accent: '#ffcf6b' },
  'board.gelo': { light: '#eef8fd', dark: '#8fc0de', accent: '#8fe3ff' },
  'board.recife': { light: '#f0e2c0', dark: '#2f86ad', accent: '#4fd1e0' },
  'board.clareira': { light: '#dcebb0', dark: '#6f9e4a', accent: '#c9f26b' },
  'board.deserto': { light: '#f0d9a4', dark: '#c58b47', accent: '#ffc46b' },
  'board.jardim': { light: '#f7efe4', dark: '#c98a92', accent: '#ff9fb3' },
  'board.mansao': { light: '#cfc6da', dark: '#4f3f68', accent: '#c7a6ff' },
  'board.castelo': { light: '#ddd5c4', dark: '#6f7684', accent: '#d7e1f0' },
};

export function paletteFor(boardId: string): BoardPalette {
  return P[boardId] ?? P['board.pergaminho'];
}

/** Cores finais das casas: claras um pouco mais sóbrias, escuras puxadas para o preto. */
export function squareColors(p: BoardPalette): { light: Color; dark: Color; accent: Color } {
  const light = new Color(p.light).lerp(new Color('#d9d4cc'), 0.25);
  const dark = new Color(p.dark).lerp(new Color('#08080a'), 0.55);
  return { light, dark, accent: new Color(p.accent) };
}
