/** Teste de ponta a ponta: dois clientes WebSocket jogam uma partida real. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { attachOnline, type OnlineServer } from './online';
import type { RoomSnapshot, ServerMessage } from '../src/shared/online-protocol';
import { getItem, isFreeItem } from '../src/shared/catalog';

/** Nos testes, só os jogadores "rico" têm o Pacote Vulcão. */
const ownsItem = (playerId: string, itemId: string) => {
  const item = getItem(itemId);
  return !!item && (isFreeItem(item) || (playerId.includes('rico') && item.bundle === 'bundle.vulcao'));
};

let server: Server;
let online: OnlineServer;
let url = '';
const finished: string[] = [];

beforeAll(async () => {
  server = createServer();
  online = attachOnline(server, { onGameOver: (room) => finished.push(room.result!.reason), owns: ownsItem });
  await new Promise<void>((r) => server.listen(0, r));
  url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`;
});

afterAll(() => {
  online.close();
  server.close();
});

class Client {
  ws: WebSocket;
  inbox: ServerMessage[] = [];
  room: RoomSnapshot | null = null;
  constructor(public id: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as ServerMessage;
      this.inbox.push(m);
      if (m.t === 'room') this.room = m.room;
    });
  }
  async open(skin?: object) {
    if (this.ws.readyState !== WebSocket.OPEN) await new Promise((r) => this.ws.once('open', r));
    this.send({ t: 'hello', playerId: this.id, name: this.id, avatar: 'avatar.torre', frame: 'frame.simples', skin });
    await this.waitFor((m) => m.t === 'welcome');
  }
  send(m: object) {
    this.ws.send(JSON.stringify(m));
  }
  async waitFor(pred: (m: ServerMessage) => boolean, ms = 2000): Promise<ServerMessage> {
    const start = Date.now();
    for (;;) {
      const i = this.inbox.findIndex(pred);
      if (i >= 0) return this.inbox.splice(i, 1)[0];
      if (Date.now() - start > ms) throw new Error(`timeout esperando mensagem em ${this.id}`);
      await new Promise((r) => setTimeout(r, 10));
    }
  }
}

describe('servidor online (WebSocket)', () => {
  it('cada jogador aparece com as próprias skins, e só as que ele tem', async () => {
    const vulcao = { pieces: 'pieces.obsidiana', board: 'board.magma', moveFx: 'move.lava', captureFx: 'capture.erupcao', forkFx: 'fork.fissuras', mateFx: 'mate.vulcao' };
    const rico = new Client('cliente-rico-9');
    const pobre = new Client('cliente-pobre-9');
    await rico.open(vulcao);
    await pobre.open(vulcao); // tenta exibir itens que não comprou
    rico.send({ t: 'create', timeControlId: '5+0', color: 'w' });
    const code = ((await rico.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>).room.code;
    pobre.send({ t: 'join', code });
    await pobre.waitFor((m) => m.t === 'room' && m.room.status === 'playing');
    await rico.waitFor((m) => m.t === 'room' && m.room.status === 'playing');
    for (const c of [rico, pobre]) {
      expect(c.room!.players.w!.skin).toEqual(vulcao);
      expect(c.room!.players.b!.skin).toMatchObject({ pieces: 'pieces.facetado', board: 'board.classico', mateFx: 'mate.coroa' });
    }
    rico.ws.close();
    pobre.ws.close();
  });

  it('cria sala, amigo entra pelo código, jogam até o mate e recebem o resultado', async () => {
    const ana = new Client('cliente-ana-1');
    const beto = new Client('cliente-beto-1');
    await ana.open();
    await beto.open();

    ana.send({ t: 'create', timeControlId: '5+0', color: 'w' });
    const created = (await ana.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>;
    expect(created.room.status).toBe('waiting');
    expect(created.room.you).toBe('w');
    const code = created.room.code;

    beto.send({ t: 'join', code: code.toLowerCase() });
    await beto.waitFor((m) => m.t === 'room' && m.room.status === 'playing');
    expect(beto.room!.you).toBe('b');

    const play = async (c: Client, uci: string, ply: number) => {
      c.send({ t: 'move', code, uci, ply });
      await ana.waitFor((m) => m.t === 'room' && m.room.moves.length === ply + 1);
      await beto.waitFor((m) => m.t === 'room' && m.room.moves.length === ply + 1);
    };

    // Lance fora da vez é recusado.
    beto.send({ t: 'move', code, uci: 'e7e5', ply: 0 });
    expect(await beto.waitFor((m) => m.t === 'error')).toMatchObject({ code: 'not_your_turn' });

    await play(ana, 'f2f3', 0);
    await play(beto, 'e7e5', 1);
    await play(ana, 'g2g4', 2);
    await play(beto, 'd8h4', 3);

    expect(ana.room!.status).toBe('over');
    expect(ana.room!.result).toMatchObject({ winner: 'b', reason: 'checkmate' });
    expect(finished).toContain('checkmate');
    // Ninguém recebe o token do outro.
    expect(ana.room!.seatToken).not.toBe(beto.room!.seatToken);
    ana.ws.close();
    beto.ws.close();
  });

  it('reconexão com o token do assento devolve a partida em andamento', async () => {
    const ana = new Client('cliente-ana-2');
    const beto = new Client('cliente-beto-2');
    await ana.open();
    await beto.open();
    ana.send({ t: 'create', timeControlId: '10+0', color: 'w' });
    const code = ((await ana.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>).room.code;
    beto.send({ t: 'join', code });
    await beto.waitFor((m) => m.t === 'room' && m.room.status === 'playing');
    ana.send({ t: 'move', code, uci: 'e2e4', ply: 0 });
    await beto.waitFor((m) => m.t === 'room' && m.room.moves.length === 1);

    const token = beto.room!.seatToken!;
    beto.ws.close();
    await ana.waitFor((m) => m.t === 'room' && m.room.players.b?.connected === false);

    const beto2 = new Client('cliente-beto-2');
    await beto2.open();
    beto2.send({ t: 'rejoin', code, seatToken: 'token-errado' });
    expect(await beto2.waitFor((m) => m.t === 'error')).toMatchObject({ code: 'bad_token' });
    beto2.send({ t: 'rejoin', code, seatToken: token });
    const back = (await beto2.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>;
    expect(back.room.you).toBe('b');
    expect(back.room.moves).toEqual(['e2e4']);
    await ana.waitFor((m) => m.t === 'room' && m.room.players.b?.connected === true);
    ana.ws.close();
    beto2.ws.close();
  });

  it('partida rápida junta dois jogadores da mesma fila', async () => {
    const c1 = new Client('cliente-fila-1');
    const c2 = new Client('cliente-fila-2');
    await c1.open();
    await c2.open();
    c1.send({ t: 'queue', timeControlId: '3+2' });
    await c1.waitFor((m) => m.t === 'queued');
    c2.send({ t: 'queue', timeControlId: '3+2' });
    const r1 = (await c1.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>;
    const r2 = (await c2.waitFor((m) => m.t === 'room')) as Extract<ServerMessage, { t: 'room' }>;
    expect(r1.room.code).toBe(r2.room.code);
    expect(r1.room.kind).toBe('quick');
    expect(new Set([r1.room.you, r2.room.you])).toEqual(new Set(['w', 'b']));
    c1.ws.close();
    c2.ws.close();
  });
});
