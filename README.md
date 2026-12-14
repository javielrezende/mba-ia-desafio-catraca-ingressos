# Catraca

Venda de ingressos de eventos com pagamento simulado e check-in na porta. Monolito Next.js +
PostgreSQL, tudo em Docker.

## Como rodar

Pré-requisitos no host: **Docker Engine com Compose v2, Git e Node.js 24 LTS**. Nada mais.

```bash
git clone git@github.com:javielrezende/mba-ia-desafio-catraca-ingressos.git catraca
cd catraca
npm run up      # sobe Postgres + app, aplica migrations e seed; termina quando está saudável
```

Não é preciso rodar `npm ci` antes: a subida acontece inteira dentro dos containers.

| O que | Comando |
|---|---|
| Subir | `npm run up` |
| Derrubar (remove containers, rede e banco) | `npm run down` |
| Gates (lint + typecheck + testes + build) | `npm ci && npm run gates` |
| Testes E2E (com o produto no ar) | `npm ci && npm run test:e2e` |
| Rodar a seed de novo (idempotente) | `DATABASE_URL=postgres://catraca:catraca@localhost:5432/catraca npm run db:seed` |
| Resetar o banco | `DATABASE_URL=postgres://catraca:catraca@localhost:5432/catraca npm run db:reset` |

Portas ocupadas? Troque por variável: `APP_PORT=3100 DB_PORT=5433 npm run up` (e use as mesmas
variáveis no `npm run down`). Para rodar dois ambientes ao mesmo tempo, dê a cada um um
`COMPOSE_PROJECT_NAME` diferente. As variáveis estão descritas em `.env.example`.

## Endereços

Com as portas padrão:

| | Endereço |
|---|---|
| Produto ($WEB) | `http://localhost:3000` |
| API de parceiros ($API) | `http://localhost:3000/api/partner` |
| Health-check | `http://localhost:3000/api/health` |

Com `APP_PORT` definido, troque `3000` pelo valor escolhido.

## Credenciais

Criadas pela seed a cada subida:

| Papel | Nome | E-mail | Senha |
|---|---|---|---|
| Organizador A | Ana Organizadora | `organizador.a@catraca.local` | `catraca-org-a` |
| Organizador B | Bruno Organizador | `organizador.b@catraca.local` | `catraca-org-b` |
| Participante | Paula Participante | `participante@catraca.local` | `catraca-participante` |

Chave de parceiro (header `X-Api-Key` em toda rota de `$API`): **`catraca-partner-key-dev`**

```bash
curl -i -H "X-Api-Key: catraca-partner-key-dev" http://localhost:3000/api/partner/events
```

Organizadores só existem pela seed; o cadastro em `/criar-conta` cria sempre um participante.

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| Brief e enunciado | `docs/brief.md`, `docs/enunciado.md` |
| PRD | `docs/PRD.md` |
| Estado das features | `docs/prd_progress.json` |
| Spec, plano e contrato por feature | `docs/F<NN>-<nome>/spec.md`, `plan.md`, `contract.md` |
| Relatórios de avaliação e design | `docs/F<NN>-<nome>/eval-report-<ts>.md`, `design-report-<ts>.md` |
| Instruções para agentes | `AGENTS.md` (porta de entrada) e `CLAUDE.md` |
| Código | `src/` (páginas em `src/app`, domínio em `src/server`, banco em `src/db`) |
| Testes | `tests/unit`, `tests/integration`, `tests/e2e` |

## Decisões

- **Stack:** TypeScript strict, Next.js 16 (App Router) como monolito — telas server-rendered e
  route handlers da API de parceiros no mesmo app; PostgreSQL 16 + Drizzle ORM com migrations
  versionadas; Vitest (unidade e integração contra Postgres efêmero via Testcontainers) e
  Playwright (E2E).
- **Ambiente:** Docker Compose com dois serviços (`db`, `app`); o container do app aplica as
  migrations e a seed antes de iniciar, e o `--wait` só libera quando os health-checks passam.
- **Contas e sessão:** sessão própria no banco (cookie `catraca_session`, HttpOnly, 7 dias; o banco
  guarda só o hash do token) e senhas com bcrypt. Sair apaga a sessão de fato.
- **Proteção de acesso:** guardas centralizadas no `src/proxy.ts` — a área de organizador redireciona
  visitantes para a entrada e responde 403 a participantes; a API de parceiros exige `X-Api-Key`.
- **Fuso:** `America/Sao_Paulo`.
- Demais decisões (lotação sob concorrência, gateway simulado, check-in) são registradas pelas
  features que as implementam.
