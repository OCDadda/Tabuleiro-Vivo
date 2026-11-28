import { useEffect, useState } from 'react';

/**
 * Roteamento mínimo por hash. As rotas internas são caminhos ("/treino/p01"),
 * mas o hash usa só letras, números e hífens ("#treino--p01"), formato que
 * também funciona quando o jogo é publicado como página do claude.ai.
 */
export function hrefFor(path: string): string {
  return `#${path.replace(/^\//, '').split('/').join('--')}`;
}

export function navigate(path: string) {
  const h = hrefFor(path);
  if (location.hash !== h && !(h === '#' && location.hash === '')) location.hash = h;
}

function parse(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split(/--|\//).filter(Boolean);
}

export function useRoute(): string[] {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parse(hash);
}
