# Tabuleiro Vivo

Jogo de xadrez para navegador (computador e celular) com partidas, treino tático, animações contextuais e personalização cosmética. Identidade, peças, sons e animações são originais deste projeto.

## Como executar

Requisitos: Node.js 20+.

```bash
npm install
npm run dev        # sobe o servidor da economia (porta 8787) e o Vite (porta 5173)
```

Abra http://localhost:5173.

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes de regras, problemas táticos, detecção de garfos e IA |
| `npm run typecheck` | Verificação de tipos |
| `npm run build` | Build de produção do front em `dist/` |
| `npm run server` | Só o servidor da economia |

Variáveis opcionais: `ECONOMY_PORT` (porta do servidor, padrão 8787) e `VITE_ECONOMY_URL` (URL da API, padrão `/api`).

## Publicar na internet (Render)

O servidor entrega **site, API e partidas online no mesmo endereço**. O arquivo `render.yaml` já descreve o serviço.

1. Suba o projeto para um repositório no GitHub.
2. No [Render](https://render.com), entre com a conta do GitHub, clique em **New → Blueprint** e escolha o repositório.
3. Confirme. O Render roda `npm ci && npm run build` e depois `npm start` (servidor em modo produção).
4. O endereço fica algo como `https://tabuleiro-vivo.onrender.com`. É só mandar para quem quiser jogar.

Para testar o modo produção localmente: `npm run build` e depois `npm start` (abre em http://localhost:8787).

Limitações do plano gratuito do Render:
- o serviço "dorme" após ~15 min sem acesso; o primeiro acesso depois disso demora ~1 min;
- o disco não é persistente: sem banco de dados, contas, ratings, saldo e itens voltam ao zero a cada deploy ou reinício (a tela de conta avisa quando é o caso). Configure um Postgres grátis — veja abaixo;
- partidas em andamento se perdem se o servidor reiniciar.

### Guardar as contas de verdade (Supabase ou Neon)

**Supabase** (banco + login por e-mail):

1. Crie um projeto em [supabase.com](https://supabase.com) (plano Free).
2. **Banco**: em **Connect**, copie a URL do **Session pooler** (a "Direct connection" só funciona por IPv6, que o Render grátis não tem). Troque `[YOUR-PASSWORD]` pela senha do banco. No Render: `DATABASE_URL` = essa URL.
3. Se o log do Render mostrar erro de certificado (`self-signed certificate`), baixe o certificado em **Database → Settings → SSL Configuration** e cole o conteúdo em `DATABASE_CA_CERT`. A conexão continua verificada.
4. **Login por e-mail**: em **Project Settings → API**, copie a **Project URL** e a chave pública **anon** (ou "publishable"). No Render: `SUPABASE_URL` e `SUPABASE_ANON_KEY`. Nunca use a chave `service_role`.
5. Em **Authentication → URL Configuration**, ponha o endereço do site (ex.: `https://tabuleiro-vivo.onrender.com`) em **Site URL** e em **Redirect URLs**. Para testar localmente, adicione também `http://localhost:5173`.
6. (Opcional) **Google**: ligue em **Authentication → Providers → Google** (precisa de um "OAuth client" no Google Cloud) e defina `SUPABASE_GOOGLE=1` no Render.

O projeto grátis do Supabase pausa após 7 dias sem nenhum acesso; é só reativar no painel.

**E-mails**: o envio padrão do Supabase é só para testes (pouquíssimos e-mails por hora). Para jogadores de verdade, configure um SMTP próprio em **Authentication → Emails → SMTP Settings** (ex.: Resend, grátis até ~100/dia). Serviços assim exigem um domínio próprio verificado (ex.: `tabuleirovivo.com.br`).

**Neon** (só banco): crie um projeto em [neon.tech](https://neon.tech), copie a connection string e ponha em `DATABASE_URL`.

Em qualquer caso o servidor cria a tabela sozinho e o log mostra `armazenamento: postgres`. Não coloque essas URLs/chaves no código nem no GitHub. Para rodar localmente com elas, copie `.env.example` para `.env` (ignorado pelo git).

## Contas, rating e ranking

- **Login por e-mail (Supabase Auth)**, quando `SUPABASE_URL`/`SUPABASE_ANON_KEY` estão definidos: cadastro com confirmação por e-mail, "esqueci a senha" e, opcionalmente, Google. O Supabase só prova quem é a pessoa; o servidor do jogo confere o token, guarda apenas o ID do Supabase (não o e-mail) e abre a sessão própria. Contas antigas podem ligar um e-mail na tela da conta.
- **Conta antiga / sem Supabase**: nome de usuário + senha. A senha é guardada só como hash scrypt; a sessão é um cookie `HttpOnly` (o JavaScript da página não o lê), com `Secure` em produção. Pedidos que mudam algo precisam vir do próprio site (checagem de `Origin`), e cadastro/login têm limite de tentativas.
- **Visitante → conta**: ao criar a conta, o Quartzo e os itens do visitante deste navegador passam para ela. Ao sair, o navegador vira um visitante novo.
- **Rating**: Glicko-2, separado em Relâmpago, Rápida e Clássica. Começa em 1500 e é "provisório" enquanto a incerteza é alta. Só vale em partidas online com relógio entre **duas contas diferentes**; a fila rápida junta ratings próximos.
- **Ranking** (`#ranking`): só contas que escolheram aparecer (dá para mudar na tela da conta). Mostra só nome de usuário e rating.
- **Histórico**: as partidas online da conta ficam no servidor e aparecem no Perfil e na tela da conta.
- Contas só com nome de usuário (sem e-mail ligado) não têm como recuperar a senha.

## O que está implementado

- **Partidas**: contra a IA (4 níveis) ou local para duas pessoas; movimentos por clique, arrasto ou teclado (setas + Enter); destaque de origem/destino, lances possíveis e último lance; xeque, mate, empates (afogamento, repetição, material insuficiente, 50 lances, acordo), abandono; relógio com 6 controles de tempo (incluindo incremento e queda de bandeira com regra de material insuficiente); histórico em notação portuguesa ou internacional; desfazer; girar tabuleiro; promoção com escolha de peça.
- **Regras**: validadas pela biblioteca [chess.js](https://github.com/jhlywa/chess.js). Nenhuma regra é reimplementada à mão.
- **IA simples** (`src/chess/ai.ts`): negamax com poda alfa-beta, aprofundamento iterativo e avaliação por material/posição, rodando num Web Worker. É identificada na interface como IA casual, não como motor profissional.
- **Animações contextuais** (`src/chess/tactics.ts` + `src/ui/components/Fx.tsx`): xeque, garfo (só quando há ameaça dupla real e a peça atacante não pode ser capturada de graça — coberto por testes), roque, captura, promoção, empate e xeque-mate. **Poses de ameaça** (`src/ui/components/Weapons.tsx`): no xeque e no mate, a peça que ameaça (inclusive em xeque descoberto) saca uma arma estilizada e mira no rei — bispo com mini sniper e mira laser, cavalo com lança, dama com espada, torre com canhãozinho, peão com lança curta — enquanto o rei treme. Nada é disparado e o alcance para na borda do rei. Cenas especiais opcionais de mate: **dama** (espada no pescoço do rei), **bispo** (disparo da sniper), **cavalo** (carga com a lança) e **torre** (bala de canhão), em estilo cartunesco — o rei tomba nocauteado, sem sangue (`MateScene.tsx`). A cena da dama (`QueenMateScene.tsx`): estilizada, sem violência gráfica, ~2,6 s, com botão Pular. Tudo pode ser desligado e respeita o "movimento reduzido" do sistema.
- **Galeria de animações** (`#animacoes`, `src/ui/screens/Showcase.tsx`): dispara cada efeito do jogo num tabuleiro de demonstração — movimento, capturas, roques, promoção, poses de ameaça de cada peça, xeque descoberto, garfos, mates, a cena da dama e o empate — um por vez ou todos em sequência, e toca cada som. Os roteiros (`src/ui/showcase/scenarios.ts`) usam lances reais e são verificados por testes.
- **Sons**: sintetizados com Web Audio, sem arquivos. São 10 timbres de lance (`src/audio/moveSounds.ts`) que o jogador escolhe na aba "Sons das peças" da galeria; o padrão é "Digital suave". O lance é um "toc" de peça em tabuleiro de madeira (estalo + ressonância grave), sintetizado — não usa gravações de outros jogos, com pequena variação a cada lance; captura e roque são dois tocs.
- **Efeitos de movimento** (`src/ui/components/MoveFx.tsx`): Deslize, Rastro de luz, Salto (a peça pula em arco), Cometa, Eco, Ondas, Rastro de fogo e Teleporte (a peça some e se materializa no destino).
- **Efeitos de garfo** (`src/ui/components/ForkFx.tsx`, categoria "Garfo" na loja): Linhas douradas (padrão), Miras, Correntes, Onda de choque, Raios e Garfo de mesa — só aparecem quando há ameaça dupla real.
- **Encerramentos de xeque-mate** (`src/ui/components/MateFx.tsx`): Coroa caída, Eclipse, Coroa voadora, Bandeira branca, Confete, Terremoto (o tabuleiro treme) e Buraco negro. As cenas especiais de dama/bispo/cavalo/torre entram logo depois do encerramento.
- **Capturas especiais** (`src/ui/components/CaptureFx.tsx`): além de Poeira, Faísca e Pétalas, a loja tem Estilhaços, Portal, Nocaute, Raio e Desintegração — todos animam um "fantasma" da própria peça capturada.
- **Botão direito**: *segurar e arrastar* de uma casa a outra desenha uma seta (aparece ao soltar; em "L" para o cavalo; Shift vermelha, Alt azul, Ctrl amarela) — só para visualizar ideias. *Clicar* numa peça (fica vermelha) e *clicar* no destino faz o lance se for a sua vez, ou arma o pré-lance se for a do adversário. Clique normal limpa as setas.
- **Ritmo da IA**: ela "pensa" de ~1 a 2,5 s por lance (mais rápido na abertura e em lances forçados; com relógio, nunca mais que 1/25 do tempo restante). Ajuste "Velocidade da IA": Rápida, Natural ou Pensativa — muda só o ritmo, não a força.
- **Pré-lances** (contra a IA e online): na vez do adversário, clique com o botão direito na peça e no destino (ou selecione/arraste com o esquerdo); as casas ficam vermelhas e o lance é feito assim que chegar a sua vez, se ainda for legal (senão é cancelado com aviso). Botão direito cancela. Pode ser desligado em Ajustes.
- **Último lance e classificação** (partidas solo): painel à direita com o lance (ex.: **Cxf7**) e a classificação calculada pelo **Stockfish 17.1** (WASM, num Web Worker): Brilhante !!, Ótimo !, Melhor ★, Excelente/Bom ✓, Imprecisão ?!, Erro ? e Capivarada ??, com "melhor era…" nos erros. Selos também no histórico e no tabuleiro. Só analisa lances já jogados; no online fica desligado durante a partida. Lógica em `src/analysis/` (testada). O motor é copiado de `node_modules/stockfish` para `public/engine` por `npm run engine` (roda sozinho antes de `dev` e `build`). Stockfish e stockfish.js são GPLv3 — créditos e links do código-fonte em Ajustes → Créditos.
- **Online** (`#online`): o servidor é o juiz — valida cada lance com a chess.js, controla o relógio, detecta mate/empate/tempo e decide o resultado. Salas com amigo por link ou código de 6 letras, partida rápida por fila, reconexão em até 60 s (assento protegido por token secreto), abandono, proposta de empate, revanche com troca de cores, emotes prontos e recompensas registradas pelo servidor (com limite diário enquanto não há login). Lógica pura em `server/onlineRoom.ts`, rede em `server/online.ts`, protocolo em `src/shared/online-protocol.ts`.
- **Treino**: 10 problemas originais em dificuldade crescente (mate em 1 e 2, garfos, cravada, ataque descoberto, promoção). Feedback para cada tentativa, dicas em dois níveis, ver solução, repetir, sequência de acertos e histórico. Problemas de mate aceitam qualquer lance que force o mate (verificado por busca). Observações sobre lances errados são marcadas como "checagem simples de regras, não é análise de motor".
- **Economia (Quartzo ◆)**: saldo, compras e recompensas ficam no **servidor** (`server/index.ts`). O navegador nunca decide saldo: se o servidor cair, a loja fica indisponível e o jogo segue normalmente. O servidor confere soluções de problemas, re-joga partidas com a chess.js antes de recompensar, usa o preço do próprio catálogo e limita recompensas diárias de partidas.
- **Loja cosmética**: peças (9 conjuntos, incluindo Pixel 8-bit e Origami com silhuetas próprias), tabuleiros (incluindo **Alto contraste gratuito**), efeitos de movimento/captura, encerramentos de mate, molduras e avatares, com prévia ao vivo e confirmação mostrando custo e saldo depois da compra. Itens nunca afetam regras, tempo ou força.
- **Desafios diários** com recompensas resgatáveis.
- **Avatares de pessoas** (`src/ui/portraits/Portrait.tsx`): retratos originais montados por partes (pele, cabelo, acessórios, roupa).
- **Treinadores** (`src/shared/trainers.ts`): Lia, Seu Bento, Prof.ª Odete e Mestre Ravi dão rosto aos 4 níveis da IA, falam no início e no fim da partida e comentam o treino (o treinador é escolhido na tela de Treino). A força de jogo continua sendo a da IA do nível. Vencer um treinador desbloqueia o avatar dele — o servidor confere a partida e registra a conquista; esses avatares não estão à venda.
- **Perfil**: nome, avatar/moldura, partidas recentes (com cópia do PGN), progresso no treino, coleção, registro de movimentações de Quartzo.
- **Ajustes**: animações, destaques táticos, cenas especiais, movimento reduzido, velocidade, som e volume, lances possíveis, coordenadas, notação, promoção automática, tema claro/escuro, privacidade, apagar dados locais.

## Arquitetura

```
src/
  chess/      lógica de xadrez pura (regras via chess.js, IA, táticas, problemas) — sem UI
  game/       hook de partida (estado, relógio, desfazer, turno da IA)
  shared/     catálogo, problemas, moedas e regras de recompensa (usados pelo front e pelo servidor)
  services/   integrações: economia (HTTP), auth, online, torneios, pagamentos
  state/      configurações e perfil local (React context)
  audio/      sons sintetizados com Web Audio (sem arquivos externos)
  ui/         componentes, peças SVG, efeitos e telas
server/       servidor Node: API, contas, economia, partidas online e site em produção
```

Para estender:

- **Novo conjunto de peças**: estilo em `PIECE_STYLES` (`src/ui/pieces/Piece.tsx`) ou silhueta própria em `CUSTOM_SETS` (`src/ui/pieces/extraSets.tsx`) + item `pieces.*` em `src/shared/catalog.ts`.
- **Novo avatar de pessoa**: entrada em `PORTRAITS` (`src/ui/portraits/Portrait.tsx`) + item `avatar.*` no catálogo.
- **Novo tabuleiro**: classe `.board.theme-<nome>` em `src/styles.css` + item `board.*` no catálogo.
- **Nova arma de ameaça**: componente em `src/ui/components/Weapons.tsx`, registrado em `WEAPONS` e `REACH`.
- **Novo efeito**: um `kind` em `FxItem` e o desenho em `FxShape` (`src/ui/components/Fx.tsx`).
- **Novo problema**: entrada em `src/shared/puzzles.ts` — os testes validam a solução automaticamente.
- **Lições de abertura/finais**: `LESSON_TRACKS` já existe em `src/shared/puzzles.ts`, marcadas como "Em breve".

## O que ainda depende de configuração

| Área | Situação | Onde conectar |
| --- | --- | --- |
| **Contas** | Funcionando: e-mail/Google via Supabase Auth (se configurado) ou usuário + senha; rating e ranking. Em produção, configure `DATABASE_URL`. | `server/accounts.ts`, `server/supabase.ts`, `src/services/supabaseAuth.ts` |
| **Partidas online** | Funcionando: link de amigo, fila rápida, revanche, reconexão e rating entre contas. | `server/online.ts`, `src/services/online.ts` |
| **Torneios** | Apenas tipos e regras de design (recompensas virtuais, Louros em saldo separado, sem apostas). | `src/services/tournaments.ts` |
| **Pagamentos reais** | **Desativados.** Não há como comprar Quartzo com dinheiro. Integração futura deve ser 100% no servidor, com webhook assinado e revisão jurídica/de segurança. | `src/services/payments.ts` |
| **Banco de dados** | Postgres quando `DATABASE_URL` existe; senão, arquivo JSON (`server/data/db.json`, ou `DATA_DIR`). | `server/db.ts` |

Limitações conhecidas:

- Partidas contra a IA rodam no navegador, então o servidor confirma que o jogo é legal e terminou em mate/empate, mas não consegue provar quem jogou. Por isso as recompensas de partida têm limite diário (8/dia) e exigem ao menos 10 lances. A solução definitiva é a partida rodar no servidor.
- Os níveis 3 e 4 da IA podem levar até ~2,5 s por lance (limite de tempo), porque a geração de lances da chess.js é lenta para busca profunda.
- O bônus inicial de 150 Quartzos e os itens marcados "Arte provisória" são de demonstração.

Fora do escopo do produto, por decisão de design: caixas-surpresa pagas, apostas, saque, transferência ou conversão de moedas em dinheiro.
