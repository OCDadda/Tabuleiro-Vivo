import { describe, expect, it } from 'vitest';
import { premoveDests } from './premove';

describe('destinos de pré-lance', () => {
  it('na posição inicial, as brancas esperando podem pré-mover como se fosse a vez delas', () => {
    // Vez das pretas; as brancas querem pré-mover.
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    const d = premoveDests(fen, 'w');
    expect(d.get('g1')).toEqual(expect.arrayContaining(['f3', 'h3', 'e2']));
    expect(d.get('d1')).toEqual(expect.arrayContaining(['e2', 'h5']));
  });

  it('peões podem pré-capturar em diagonal mesmo com a casa vazia', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    const d = premoveDests(fen, 'w');
    expect(d.get('e4')).toEqual(expect.arrayContaining(['e5', 'd5', 'f5']));
  });

  it('não inclui casas ocupadas por peças da própria cor', () => {
    const d = premoveDests('4k3/8/8/8/8/8/3PP3/4K3 b - - 0 1', 'w');
    expect(d.get('e1') ?? []).not.toContain('d2');
    expect(d.get('e1') ?? []).not.toContain('e2');
  });
});
