/**
 * Lê o arquivo .env (se existir) antes de qualquer outro módulo do servidor.
 * Em produção (Render) as variáveis vêm do painel; o .env é só para o computador local
 * e não vai para o GitHub (.gitignore).
 */
try {
  process.loadEnvFile?.('.env');
} catch {
  /* sem .env: tudo bem */
}
