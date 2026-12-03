/**
 * Traduções. O texto em português é a própria chave: t('Voltar ao treino') devolve
 * a versão do idioma atual, ou o original se faltar tradução.
 *
 * - Variáveis: t('Resolvi em {n} tentativas', { n: 2 }).
 * - Lances entre «» viram {0}, {1}… na chave: «Nf4+», «Ke4» (uma sequência seguida
 *   conta como um só) — assim "O lance é «Nf3»." e "O lance é «e4»." usam a mesma tradução.
 * - Textos longos sem tradução inteira são traduzidos frase a frase.
 */
import { EN } from './en';
import { ES } from './es';

export type Lang = 'pt' | 'en' | 'es';

export const LANGS: { id: Lang; label: string; flag: string }[] = [
  { id: 'pt', label: 'Português', flag: '🇧🇷' },
  { id: 'en', label: 'English', flag: '🇺🇸' },
  { id: 'es', label: 'Español', flag: '🇪🇸' },
];

const DICTS: Record<Exclude<Lang, 'pt'>, Record<string, string>> = { en: EN, es: ES };

let current: Lang = 'pt';

export function setLang(l: Lang) {
  current = l;
}

export function getLang(): Lang {
  return current;
}

/** Idioma do aparelho, para a primeira visita. */
export function detectLang(): Lang {
  try {
    const l = (navigator.language || 'pt').toLowerCase();
    if (l.startsWith('pt')) return 'pt';
    if (l.startsWith('es')) return 'es';
    return 'en';
  } catch {
    return 'pt';
  }
}

type Vars = Record<string, string | number | null | undefined>;

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

const RUN = /«[^»]*»(?:(?:, | e | y | and )«[^»]*»)*/g;

function lookupOne(dict: Record<string, string>, s: string): string | undefined {
  const hit = dict[s];
  if (hit !== undefined) return hit;
  if (!s.includes('«')) return undefined;
  const runs: string[] = [];
  const key = s.replace(RUN, (m) => `{${runs.push(m) - 1}}`);
  const tr = dict[key];
  if (tr === undefined) return undefined;
  return tr.replace(/\{(\d+)\}/g, (_, i: string) => joinRun(runs[Number(i)] ?? ''));
}

/** A conjunção de "«a», «b» e «c»" também muda de idioma. */
function joinRun(run: string) {
  if (current === 'pt') return run;
  return run.replace(/» e «/g, current === 'es' ? '» y «' : '» and «');
}

function lookup(dict: Record<string, string>, s: string): string | undefined {
  const one = lookupOne(dict, s);
  if (one !== undefined) return one;
  // Frase a frase (só se todas tiverem tradução).
  const parts = s.match(/[^.!?]+(?:[.!?]+(?:\s+|$)|$)/g);
  if (!parts || parts.length < 2) return undefined;
  const out: string[] = [];
  for (const p of parts) {
    const trimmed = p.trim();
    const tr = lookupOne(dict, trimmed);
    if (tr === undefined) return undefined;
    out.push(tr);
  }
  return out.join(' ');
}

export function t(pt: string | undefined, vars?: Vars): string {
  if (!pt) return '';
  if (current === 'pt') return fill(pt, vars);
  return fill(lookup(DICTS[current], pt) ?? pt, vars);
}

/** Para testes: existe tradução (inteira ou frase a frase) para este texto? */
export function hasTranslation(lang: Exclude<Lang, 'pt'>, pt: string): boolean {
  return lookup(DICTS[lang], pt) !== undefined;
}

/** Para testes: tradução num idioma específico, sem mexer no atual. */
export function tIn(lang: Lang, pt: string, vars?: Vars): string {
  const prev = current;
  current = lang;
  try {
    return t(pt, vars);
  } finally {
    current = prev;
  }
}

/** Plural simples: tp(n, '1 dia', '{n} dias'). */
export function tp(n: number, one: string, many: string): string {
  return t(n === 1 ? one : many, { n });
}

/** Locale para datas e números. */
export function locale(): string {
  return current === 'pt' ? 'pt-BR' : current === 'es' ? 'es' : 'en-US';
}

/** Mensagens que chegam prontas do servidor (sempre em português). */
const SERVER_PATTERNS: [RegExp, string, (m: RegExpMatchArray) => Vars][] = [
  [/^Problema resolvido: (.+)$/, 'Problema resolvido: {title}', (m) => ({ title: t(m[1]) })],
  [/^Desafio diário: (.+)$/, 'Desafio diário: {title}', (m) => ({ title: t(m[1]) })],
  [/^Vitória contra a IA \(nível (\d)\)$/, 'Vitória contra a IA (nível {level})', (m) => ({ level: m[1] })],
  [/^Compra: (.+) \((\d+) itens\)$/, 'Compra: {name} ({n} itens)', (m) => ({ name: t(m[1]), n: m[2] })],
  [/^Compra: (.+)$/, 'Compra: {name}', (m) => ({ name: t(m[1]) })],
  [/^Desbloqueado: avatar (.+)$/, 'Desbloqueado: avatar {name}', (m) => ({ name: t(m[1]) })],
  [/^Este item não está à venda: (.+)\.$/, 'Este item não está à venda: {hint}.', (m) => ({ hint: t(m[1]) })],
];

export function tServer(msg: string | undefined): string {
  if (!msg || current === 'pt') return msg ?? '';
  const direct = lookup(DICTS[current], msg);
  if (direct !== undefined) return direct;
  for (const [re, key, vars] of SERVER_PATTERNS) {
    const m = msg.match(re);
    if (m) return t(key, vars(m));
  }
  return msg;
}
