/**
 * Login pelo Supabase Auth (e-mail com confirmação, nova senha, Google).
 *
 * O Supabase só prova QUEM é a pessoa. Depois disso o nosso servidor abre a
 * mesma sessão por cookie das contas antigas: rating, Quartzo e ranking
 * continuam aqui. Não guardamos o e-mail — só o ID do usuário no Supabase.
 *
 * Variáveis: SUPABASE_URL, SUPABASE_ANON_KEY (chave pública "anon"/"publishable"),
 * SUPABASE_GOOGLE=1 se o login com Google estiver ligado no painel do Supabase.
 * A chave secreta service_role NÃO é usada nem deve ser colocada aqui.
 */
export const SUPABASE_URL = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY ?? '').trim();
export const SUPABASE_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
export const SUPABASE_GOOGLE = process.env.SUPABASE_GOOGLE === '1';

export interface SupabaseUser {
  id: string;
  /** E-mail confirmado (ou login social, que já vem confirmado). */
  confirmed: boolean;
}

/** Pergunta ao Supabase de quem é o token. null = token inválido ou expirado. */
export async function verifySupabaseToken(accessToken: string): Promise<SupabaseUser | null> {
  if (!SUPABASE_ENABLED || !accessToken || accessToken.length > 8192) return null;
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('supabase_unreachable');
  }
  if (!res.ok) return null;
  const u = (await res.json()) as { id?: string; email_confirmed_at?: string | null; confirmed_at?: string | null; app_metadata?: { provider?: string } };
  if (!u.id) return null;
  const provider = u.app_metadata?.provider ?? 'email';
  return { id: u.id, confirmed: provider !== 'email' || !!(u.email_confirmed_at ?? u.confirmed_at) };
}

export function publicSupabaseConfig() {
  return SUPABASE_ENABLED ? { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY, google: SUPABASE_GOOGLE } : null;
}
