import { describe, expect, it } from 'vitest';
import { OnlineRoom } from './onlineRoom';
import { FIRST_MOVE_TIMEOUT_MS, RECONNECT_GRACE_MS } from '../src/shared/online-protocol';

const A = { playerId: 'jogador-aaaa', name: 'Ana', avatar: 'avatar.torre', frame: 'frame.simples' };
const B = { playerId: 'jogador-bbbb', name: 'Beto', avatar: 'avatar.torre', frame: 'frame.simples' };

function room(tc = '5+0') {
  const r = new OnlineRoom('ABC234', tc, 'friend', 'w');
  r.addPlayer(A, 0);
  r.addPlayer(B, 0);
  return r;
}

describe('sala online', () => {
  it('quem cria escolhe a cor e a partida começa com dois jogadores', () => {
    const r = new OnlineRoom('ABC234', '5+0', 'friend', 'b');
    const a = r.addPlayer(A, 0);
    expect(a).toMatchObject({ color: 'b' });
    expect(r.status).toBe('waiting');
    const b = r.addPlayer(B, 0);
    expect(b).toMatchObject({ color: 'w' });
    expect(r.status).toBe('playing');
    expect(r.addPlayer({ ...A, playerId: 'terceiro-cccc' }, 0)).toMatchObject({ error: 'full' });
  });

  it('o mesmo jogador entrando de novo recebe o mesmo assento', () => {
    const r = room();
    const again = r.addPlayer(A, 10);
    expect(again).toMatchObject({ color: 'w', token: r.seats.w!.token });
  });

  it('recusa lance fora da vez, ilegal ou fora de sincronia', () => {
    const r = room();
    expect(r.move('b', 'e7e5', 0, 100)).toMatchObject({ error: 'not_your_turn' });
    expect(r.move('w', 'e2e5', 0, 100)).toMatchObject({ error: 'illegal' });
    expect(r.move('w', 'e2e4', 3, 100)).toMatchObject({ error: 'stale' });
    expect(r.move('w', 'e2e4', 0, 100)).toBe(true);
    expect(r.moves).toEqual(['e2e4']);
  });

  it('relógio do servidor: começa após o 1º lance das brancas, desconta e soma incremento', () => {
    const r = room('3+2');
    r.move('w', 'e2e4', 0, 1000);
    expect(r.remaining('w', 5000)).toBe(180_000);
    expect(r.remaining('b', 5000)).toBe(176_000);
    r.move('b', 'e7e5', 1, 5000);
    expect(r.clock.b).toBe(176_000 + 2000);
  });

  it('queda de bandeira encerra a partida', () => {
    const r = room('1+0');
    r.move('w', 'e2e4', 0, 0);
    r.move('b', 'e7e5', 1, 1000);
    expect(r.tick(1000 + 60_001)).toBe(true);
    expect(r.result).toMatchObject({ winner: 'b', reason: 'timeout' });
  });

  it('xeque-mate é detectado pelo servidor', () => {
    const r = room();
    ['f2f3', 'e7e5', 'g2g4', 'd8h4'].forEach((u, i) => expect(r.move(i % 2 ? 'b' : 'w', u, i, i * 100)).toBe(true));
    expect(r.status).toBe('over');
    expect(r.result).toMatchObject({ winner: 'b', reason: 'checkmate' });
  });

  it('abandono, empate combinado e cancelamento antes do 2º lance', () => {
    const r1 = room();
    r1.resign('w');
    expect(r1.result).toMatchObject({ reason: 'aborted' });

    const r2 = room();
    r2.move('w', 'e2e4', 0, 0);
    r2.move('b', 'e7e5', 1, 0);
    r2.resign('b');
    expect(r2.result).toMatchObject({ winner: 'w', reason: 'resign' });

    const r3 = room();
    r3.move('w', 'e2e4', 0, 0);
    r3.move('b', 'e7e5', 1, 0);
    r3.draw('w', 'offer');
    expect(r3.drawOffer).toBe('w');
    r3.draw('b', 'accept');
    expect(r3.result).toMatchObject({ result: '1/2-1/2', reason: 'agreement' });

    const r4 = room();
    expect(r4.tick(FIRST_MOVE_TIMEOUT_MS + 1)).toBe(true);
    expect(r4.result).toMatchObject({ reason: 'aborted' });
  });

  it('desconexão longa vira W.O.; voltar a tempo cancela', () => {
    const r = room();
    r.move('w', 'e2e4', 0, 0);
    r.move('b', 'e7e5', 1, 0);
    r.setConnected('b', false, 1000);
    expect(r.tick(1000 + RECONNECT_GRACE_MS - 10)).toBe(false);
    r.setConnected('b', true, 1000 + RECONNECT_GRACE_MS - 5);
    expect(r.tick(1000 + RECONNECT_GRACE_MS + 10)).toBe(false);
    r.setConnected('b', false, 70_000);
    expect(r.tick(70_000 + RECONNECT_GRACE_MS)).toBe(true);
    expect(r.result).toMatchObject({ winner: 'w', reason: 'abandon' });
  });

  it('revanche aceita troca as cores', () => {
    const r = room();
    r.resign('w');
    r.rematch('w', 'offer', 10);
    expect(r.rematchOffer).toBe('w');
    r.rematch('b', 'accept', 20);
    expect(r.status).toBe('playing');
    expect(r.seats.w!.playerId).toBe(B.playerId);
    expect(r.gameNo).toBe(2);
  });

  it('o snapshot não vaza o token do adversário', () => {
    const r = room();
    const s = r.snapshot('w', 0);
    expect(s.seatToken).toBe(r.seats.w!.token);
    expect(JSON.stringify(s)).not.toContain(r.seats.b!.token);
  });

  it('emotes: só os da lista e com intervalo mínimo', () => {
    const r = room();
    expect(r.sendEmote('w', 'xingamento', 0)).toMatchObject({ error: 'bad_emote' });
    expect(r.sendEmote('w', 'boa', 5000)).toBe(true);
    expect(r.sendEmote('w', 'boa', 5500)).toMatchObject({ error: 'slow_down' });
  });
});
