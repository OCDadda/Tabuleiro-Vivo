import { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { BUNDLES, CATALOG, KIND_LABEL, KIND_ORDER, bundleQuote, getBundle, getItem, type Bundle, type CatalogItem, type ItemKind, isFreeItem } from '../../shared/catalog';
import { CURRENCY } from '../../shared/currency';
import { useStore } from '../../state/store';
import { economy, ECONOMY_DISABLED } from '../../services/economy';
import { PAYMENTS_STATUS } from '../../services/payments';
import { BundleMoneyButton, PremiumShop, usePremiumCatalog } from './Premium';
import { Amount, Avatar, Badge, Modal } from '../components/common';
import { Board } from '../components/Board';
import { FxLayer, useFxQueue, type FxItem } from '../components/Fx';
import { Piece } from '../pieces/Piece';
import { sound } from '../../audio/sound';
import { mateStyle } from '../components/MateFx';
import { detectFork } from '../../chess/tactics';
import { navigate } from '../router';
import { idsForHistory } from '../../chess/pieceIds';
import { parseUci } from '../../chess/core';

import { t, tServer } from '../../i18n';
export function Shop() {
  const store = useStore();
  const { wallet, walletStatus, walletError, equipped } = store;
  const [kind, setKind] = useState<ItemKind>('pieces');
  const [confirm, setConfirm] = useState<CatalogItem | null>(null);
  const [preview, setPreview] = useState<CatalogItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justBought, setJustBought] = useState<CatalogItem | null>(null);
  const [confirmBundle, setConfirmBundle] = useState<Bundle | null>(null);
  const [boughtBundle, setBoughtBundle] = useState<Bundle | null>(null);

  const premiumCatalog = usePremiumCatalog();
  const owned = new Set(wallet?.owned ?? []);
  const items = CATALOG.filter((i) => i.kind === kind);
  const online = walletStatus === 'ready' && !!wallet;

  async function buy(item: CatalogItem) {
    setBusy(true);
    setError(null);
    try {
      const r = await economy.purchase(item.id);
      store.setWallet(r.wallet);
      sound.play('coin');
      setJustBought(item);
      setConfirm(null);
    } catch (e) {
      setError(tServer((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function buyBundle(bundle: Bundle) {
    setBusy(true);
    setError(null);
    try {
      const r = await economy.purchaseBundle(bundle.id);
      store.setWallet(r.wallet);
      sound.play('coin');
      setBoughtBundle(bundle);
      setConfirmBundle(null);
    } catch (e) {
      setError(tServer((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  function equipBundle(bundle: Bundle) {
    for (const id of bundle.items) store.equip(id);
  }

  return (
    <div className="shop">
      <div className="page-head">
        <div>
          <h1>{t('Personalizar')}</h1>
          <p className="muted">{t('Itens cosméticos mudam só a aparência — nunca as regras, o tempo ou a força das peças.')}</p>
          <button type="button" className="link" onClick={() => navigate('/animacoes')}>
            {t('Ver todos os efeitos na galeria de animações')}
          </button>
        </div>
        <div className="balance-card">
          <span className="muted small">{t('Seu saldo')}</span>
          {online ? <Amount n={wallet!.balance} /> : <span className="muted">—</span>}
          <span className="muted small">{t('Ganhe {plural} jogando, treinando e nos desafios diários.', { plural: CURRENCY.plural })}</span>
        </div>
      </div>

      {!online && walletStatus !== 'loading' && (
        <div className="notice warn" role="alert">
          <strong>{t('Loja indisponível.')}</strong> {walletError ?? ''}{' '}{t('O saldo e as compras só são confirmados pelo servidor, então não dá para comprar sem ele. Os itens gratuitos continuam disponíveis e você pode ver a prévia de todos.')}
          {!ECONOMY_DISABLED && (
            <button type="button" className="btn small" onClick={() => store.refreshWallet()}>
              {t('Tentar de novo')}
            </button>
          )}
        </div>
      )}

      <PremiumShop catalog={premiumCatalog.catalog} currency={premiumCatalog.currency} setCurrency={premiumCatalog.setCurrency} />

      <h2 className="section-title">{t('Pacotes temáticos')}</h2>
      <div className="bundle-grid">
        {BUNDLES.map((b) => {
          const quote = bundleQuote(b, owned);
          const complete = quote.missing.length === 0;
          const piecesId = b.items.find((id) => id.startsWith('pieces.'))!;
          return (
            <article key={b.id} className={`bundle-card bundle-${b.id.replace('bundle.', '')}`}>
              <div className="bundle-pieces" aria-hidden="true">
                {(['k', 'q', 'b', 'n', 'r', 'p'] as const).map((tt, i) => (
                  <Piece key={tt} type={tt} color={i % 2 ? 'b' : 'w'} set={piecesId} />
                ))}
              </div>
              <h3>{b.name}</h3>
              <p className="small">{b.description}</p>
              <div className="row wrap">
                <span className="bundle-tag">{b.items.length}{' '}{t('itens')}</span>
                <span className="bundle-tag">{Math.round(b.discount * 100)}{t('% de desconto')}</span>
                {!complete && quote.missing.length < b.items.length && <span className="bundle-tag">{t('faltam')}{' '}{quote.missing.length}</span>}
              </div>
              <div className="bundle-foot">
                {complete ? (
                  <>
                    <span>{t('Você já tem o pacote completo.')}</span>
                    <button type="button" className="btn small primary" onClick={() => equipBundle(b)}>
                      {t('Equipar tudo')}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="bundle-price">
                      <s>
                        <Amount n={quote.full} />
                      </s>
                      <strong>
                        <Amount n={quote.price} />
                      </strong>
                    </span>
                    <span className="bundle-buy">
                      <button type="button" className="btn small primary" disabled={!online} onClick={() => (setError(null), setConfirmBundle(b))}>
                        {t('Ver pacote')}
                      </button>
                      <BundleMoneyButton bundleId={b.id} catalog={premiumCatalog.catalog} currency={premiumCatalog.currency} />
                    </span>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="tabs" role="tablist" aria-label={t('Categorias')}>
        {KIND_ORDER.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={`tab ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div className="item-grid">
        {items.map((item) => {
          const has = isFreeItem(item) || owned.has(item.id);
          const isEquipped = equipped[item.kind] === item.id;
          const affordable = online && wallet!.balance >= item.price;
          return (
            <article key={item.id} className={`item-card ${isEquipped ? 'equipped' : ''}`}>
              <button type="button" className="item-preview" onClick={() => setPreview(item)} aria-label={t('Prévia de {name}', { name: item.name })}>
                <ItemThumb item={item} />
                <span className="preview-hint">{t('Prévia')}</span>
              </button>
              <div className="item-info">
                <div className="item-title">
                  <strong>{item.name}</strong>
                  {item.placeholder && <Badge tone="demo">{t('Arte provisória')}</Badge>}
                </div>
                {item.bundle && <span className="item-bundle-tag">{getBundle(item.bundle)?.name}</span>}
                <p className="muted small">{item.description}</p>
              </div>
              <div className="item-actions">
                {isEquipped ? (
                  <Badge tone="ok">{t('Equipado')}</Badge>
                ) : has ? (
                  <button type="button" className="btn small" onClick={() => store.equip(item.id)}>
                    {t('Equipar')}
                  </button>
                ) : item.unlock ? (
                  <span className="unlock-hint" title={t('Conquista registrada pelo servidor')}>
                    🔒 {item.unlock.hint}
                  </span>
                ) : (
                  <button type="button" className="btn small primary" disabled={!online} onClick={() => setConfirm(item)} title={!affordable && online ? t('Saldo insuficiente') : undefined}>
                    <Amount n={item.price} />
                  </button>
                )}
                {isFreeItem(item) && <span className="muted small">{t('Gratuito')}</span>}
                {item.unlock && has && <span className="muted small">{t('Conquistado')}</span>}
              </div>
            </article>
          );
        })}
      </div>

      <section className="notice info">
        <strong>{t('Como funciona a economia')}</strong>
        <ul>
          <li>
            {t('{plural} são ganhos ao resolver problemas, terminar partidas e completar desafios diários. Tudo é registrado no servidor.', { plural: CURRENCY.plural })}
          </li>
          <li>{t(PAYMENTS_STATUS)}</li>
          <li>{t('Não há caixas-surpresa, apostas, saques, nem conversão em dinheiro.')}</li>
        </ul>
      </section>

      {confirm && wallet && (
        <Modal
          title={t('Obter “{name}”?', { name: confirm.name })}
          onClose={() => !busy && setConfirm(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirm(null)} disabled={busy}>
                {t('Cancelar')}
              </button>
              <button type="button" className="btn primary" onClick={() => buy(confirm)} disabled={busy || wallet.balance < confirm.price}>
                {busy ? t('Confirmando…') : t('Confirmar compra')}
              </button>
            </>
          }
        >
          <div className="confirm-body">
            <ItemThumb item={confirm} />
            <dl className="price-table">
              <dt>{t('Custo')}</dt>
              <dd>
                <Amount n={confirm.price} />
              </dd>
              <dt>{t('Saldo atual')}</dt>
              <dd>
                <Amount n={wallet.balance} />
              </dd>
              <dt>{t('Saldo depois')}</dt>
              <dd className={wallet.balance < confirm.price ? 'error-text' : ''}>
                {wallet.balance < confirm.price ? t('Saldo insuficiente') : <Amount n={wallet.balance - confirm.price} />}
              </dd>
            </dl>
            <p className="muted small">{t('Item puramente visual. A compra é confirmada pelo servidor; nenhum dinheiro real é envolvido.')}</p>
            {error && <p className="error-text">{error}</p>}
          </div>
        </Modal>
      )}

      {confirmBundle && wallet && (
        <BundleView
          key={confirmBundle.id}
          bundle={confirmBundle}
          balance={wallet.balance}
          owned={owned}
          busy={busy}
          error={error}
          onCancel={() => !busy && setConfirmBundle(null)}
          onConfirm={() => buyBundle(confirmBundle)}
        />
      )}

      {boughtBundle && (
        <Modal
          title={t('Pacote obtido!')}
          onClose={() => setBoughtBundle(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setBoughtBundle(null)}>
                {t('Agora não')}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  equipBundle(boughtBundle);
                  setBoughtBundle(null);
                }}
              >
                {t('Equipar tudo')}
              </button>
            </>
          }
        >
          <p>
            {t('Todos os itens do')}{' '}<strong>{boughtBundle.name}</strong>{' '}{t('agora fazem parte da sua coleção. Você pode equipar tudo de uma vez ou escolher item por item.')}
          </p>
        </Modal>
      )}

      {justBought && (
        <Modal
          title={t('Item obtido!')}
          onClose={() => setJustBought(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setJustBought(null)}>
                {t('Agora não')}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  store.equip(justBought.id);
                  setJustBought(null);
                }}
              >
                {t('Equipar agora')}
              </button>
            </>
          }
        >
          <p>
            <strong>{justBought.name}</strong>{' '}{t('agora faz parte da sua coleção.')}
          </p>
        </Modal>
      )}

      {preview && (
        <Modal
          title={t('Prévia: {name}', { name: preview.name })}
          onClose={() => setPreview(null)}
          actions={
            <button type="button" className="btn" onClick={() => setPreview(null)}>
              {t('Fechar')}
            </button>
          }
        >
          <ItemPreview item={preview} />
        </Modal>
      )}
    </div>
  );
}

/** Ordem da prévia automática: primeiro o que se mexe. */
const BUNDLE_TOUR: ItemKind[] = ['moveFx', 'captureFx', 'forkFx', 'mateFx', 'pieces', 'board', 'frame', 'avatar'];

/** Janela do pacote: prévia de cada item com o visual do pacote inteiro, depois o preço. */
function BundleView({
  bundle,
  balance,
  owned,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  bundle: Bundle;
  balance: number;
  owned: Set<string>;
  busy: boolean;
  error: string | null;
  onCancel(): void;
  onConfirm(): void;
}) {
  const items = BUNDLE_TOUR.map((k) => bundle.items.map((id) => getItem(id)!).find((i) => i.kind === k)).filter(Boolean) as CatalogItem[];
  const context = Object.fromEntries(items.map((i) => [i.kind, i.id])) as Partial<Record<ItemKind, string>>;
  const [selected, setSelected] = useState(0);
  const [touring, setTouring] = useState(true);
  const quote = bundleQuote(bundle, owned);
  const short = balance < quote.price;
  const item = items[selected];

  // Passa pelos itens sozinho até a pessoa escolher um.
  useEffect(() => {
    if (!touring) return;
    const tt = setTimeout(() => setSelected((i) => (i + 1) % items.length), item.kind === 'mateFx' ? 5200 : 4200);
    return () => clearTimeout(tt);
  }, [touring, selected, items.length, item.kind]);

  return (
    <Modal
      wide
      title={bundle.name}
      onClose={onCancel}
      actions={
        quote.missing.length > 0 ? (
          <>
            <button type="button" className="btn" onClick={onCancel} disabled={busy}>
              {t('Fechar')}
            </button>
            <button type="button" className="btn primary" onClick={onConfirm} disabled={busy || short}>
              {busy ? t('Confirmando…') : (
                <>
                  {t('Comprar pacote por')}{' '}<Amount n={quote.price} />
                </>
              )}
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={onCancel}>
            {t('Fechar')}
          </button>
        )
      }
    >
      <div className="bundle-view">
        <div className="bundle-stage">
          <div className="bundle-stage-head">
            <span className="muted small">{KIND_LABEL[item.kind]}</span>
            <strong>{item.name}</strong>
            <p className="muted small">{item.description}</p>
          </div>
          <ItemPreview key={item.id} item={item} context={context} />
          <div className="row bundle-tour">
            <button type="button" className="btn small" onClick={() => setTouring((tt) => !tt)}>
              {touring ? t('Pausar apresentação') : t('Continuar apresentação')}
            </button>
          </div>
        </div>

        <div className="bundle-side">
          <ul className="bundle-items" aria-label={t('Itens do pacote')}>
            {items.map((it, i) => {
              const has = owned.has(it.id);
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    className={`bundle-item ${i === selected ? 'on' : ''}`}
                    aria-pressed={i === selected}
                    onClick={() => {
                      setSelected(i);
                      setTouring(false);
                    }}
                  >
                    <ItemThumb item={it} context={context} />
                    <span className="bundle-item-text">
                      <span className="muted small">{KIND_LABEL[it.kind]}</span>
                      <strong>{it.name}</strong>
                      <span className="small">{has ? t('já é seu') : <Amount n={it.price} />}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {quote.missing.length === 0 ? (
            <p className="muted">{t('Você já tem todos os itens deste pacote.')}</p>
          ) : (
            <dl className="price-table">
              <dt>{quote.missing.length === items.length ? t('Itens separados') : t('Itens que faltam ({length})', { length: quote.missing.length })}</dt>
              <dd>
                <s>
                  <Amount n={quote.full} />
                </s>
              </dd>
              <dt>{t('Pacote ({round}% off)', { round: Math.round(bundle.discount * 100) })}</dt>
              <dd>
                <Amount n={quote.price} />
              </dd>
              <dt>{t('Saldo depois')}</dt>
              <dd className={short ? 'error-text' : ''}>{short ? t('Saldo insuficiente') : <Amount n={balance - quote.price} />}</dd>
            </dl>
          )}
          <p className="muted small">{t('Itens puramente visuais. O desconto vale só para o que você ainda não tem, e o preço é conferido pelo servidor.')}</p>
          {error && <p className="error-text">{error}</p>}
        </div>
      </div>
    </Modal>
  );
}

function ItemThumb({ item, context }: { item: CatalogItem; context?: Partial<Record<ItemKind, string>> }) {
  const store = useStore();
  const equipped = { ...store.equipped, ...context };
  switch (item.kind) {
    case 'pieces':
      return (
        <div className="thumb thumb-pieces">
          {(['k', 'q', 'n'] as const).map((p) => (
            <Piece key={p} type={p} color="w" set={item.id} />
          ))}
          {(['b', 'r', 'p'] as const).map((p) => (
            <Piece key={p + 'b'} type={p} color="b" set={item.id} />
          ))}
        </div>
      );
    case 'board':
      return (
        <div className={`thumb thumb-board board theme-${item.id.replace('board.', '')}`}>
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} className={`sq ${(Math.floor(i / 4) + i) % 2 ? 'dark' : 'light'}`} />
          ))}
        </div>
      );
    case 'avatar':
      return (
        <div className="thumb thumb-center">
          <Avatar avatarId={item.id} frameId={equipped.frame} size={64} />
        </div>
      );
    case 'frame':
      return (
        <div className="thumb thumb-center">
          <Avatar avatarId={equipped.avatar} frameId={item.id} size={64} />
        </div>
      );
    default:
      return (
        <div className={`thumb thumb-fx fx-${item.id.replace('.', '-')}`}>
          <Piece type={item.kind === 'mateFx' ? 'k' : 'n'} color={item.kind === 'mateFx' ? 'b' : 'w'} set={equipped.pieces} />
        </div>
      );
  }
}

const PREVIEW_SCRIPTS: Partial<Record<ItemKind, { fen: string; moves: string[] }>> = {
  moveFx: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['g1f3', 'g8f6', 'e2e4'] },
  captureFx: { fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4d5', 'd8d5'] },
  mateFx: { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', moves: ['d1d8'] },
  forkFx: { fen: 'r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1', moves: ['b5c7'] },
};

function ItemPreview({ item, context }: { item: CatalogItem; context?: Partial<Record<ItemKind, string>> }) {
  const store = useStore();
  const { reducedMotion, settings } = store;
  const equipped = { ...store.equipped, ...context };
  const script = PREVIEW_SCRIPTS[item.kind];
  const [step, setStep] = useState(0);
  const fx = useFxQueue(!reducedMotion, settings.animSpeed);
  const startFen = script?.fen ?? new Chess().fen();

  const { chess, moves } = useMemo(() => {
    const c = new Chess(startFen);
    const ms = (script?.moves ?? []).slice(0, step).map((u) => c.move(parseUci(u)));
    return { chess: c, moves: ms };
  }, [startFen, script, step]);

  useEffect(() => {
    if (!script) return;
    const tt = setTimeout(() => setStep((s) => (s >= script.moves.length ? 0 : s + 1)), step >= script.moves.length ? 1800 : 900);
    return () => clearTimeout(tt);
  }, [step, script]);

  useEffect(() => {
    const m = moves[moves.length - 1];
    if (!m) return;
    const list: FxItem[] = [];
    if (item.kind === 'moveFx' && item.id === 'move.rastro') list.push({ kind: 'trail', from: m.from, to: m.to });
    else if (item.kind === 'moveFx' && item.id !== 'move.deslize')
      list.push({ kind: 'moveFx', variant: item.id, from: m.from, to: m.to, piece: m.piece, color: m.color, set: equipped.pieces });
    if (item.kind === 'captureFx' && m.captured)
      list.push({ kind: 'capture', square: m.to, variant: item.id, piece: m.captured, color: m.color === 'w' ? 'b' : 'w', from: m.from, set: equipped.pieces });
    if (item.kind === 'forkFx') {
      const after = new Chess(startFen);
      (script?.moves ?? []).slice(0, moves.length).forEach((u) => after.move(parseUci(u)));
      const fork = detectFork(after, m);
      if (fork) list.push({ kind: 'fork', attacker: fork.attacker, targets: fork.targets, variant: item.id });
    }
    if (item.kind === 'mateFx') {
      list.push({ kind: 'mateRing', square: m.to });
      if (mateStyle(item.id).fxMs) list.push({ kind: 'mateFx', variant: item.id, king: 'g8', mating: m.to, winner: m.color });
    }
    fx.push(list);
  }, [moves.length]);

  const kingSq = item.kind === 'mateFx' && chess.isCheckmate() ? ('g8' as Square) : null;
  const pieceSet = item.kind === 'pieces' ? item.id : equipped.pieces;
  const boardTheme = item.kind === 'board' ? item.id : equipped.board;

  if (item.kind === 'avatar' || item.kind === 'frame') {
    return (
      <div className="thumb-center big-preview">
        <Avatar avatarId={item.kind === 'avatar' ? item.id : equipped.avatar} frameId={item.kind === 'frame' ? item.id : equipped.frame} size={120} pieceSet={equipped.pieces} />
      </div>
    );
  }

  return (
    <div className="preview-board">
      <Board
        fen={chess.fen()}
        ids={idsForHistory(startFen, moves)}
        orientation="w"
        movable={null}
        legalMoves={[]}
        lastMove={moves.length ? { from: moves[moves.length - 1].from, to: moves[moves.length - 1].to } : null}
        onMove={() => {}}
        moveStyle={item.kind === 'moveFx' ? item.id : equipped.moveFx}
        pieceSet={pieceSet}
        boardTheme={boardTheme}
        showLegal={false}
        showCoords={false}
        squareClass={kingSq ? { [kingSq]: 'mated' } : {}}
        pieceClass={kingSq ? { [kingSq]: mateStyle(item.id).kingClass } : {}}
        boardClass={kingSq && !reducedMotion ? mateStyle(item.id).boardClass : undefined}
        overlay={<FxLayer items={fx.items} orientation="w" />}
        label={t('Prévia de {name}', { name: item.name })}
      />
      {reducedMotion && item.kind !== 'pieces' && item.kind !== 'board' && <p className="muted small">{t('Movimento reduzido ativo: as animações aparecem de forma simplificada.')}</p>}
    </div>
  );
}
