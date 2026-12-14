# AGENTS.md — Catraca

Porta de entrada para qualquer agente (ou pessoa) que vá trabalhar neste repositório. O Catraca
é um monolito Next.js que vende ingressos de eventos, simula o gateway de pagamento e faz o
check-in na porta. A especificação de produto está em `docs/PRD.md`.

## Comandos

No host só são necessários **Docker Engine com Compose v2, Git e Node.js 24 LTS**. Todo o resto
roda em container.

| O que | Comando | Observação |
|---|---|---|
| Subir o produto | `npm run up` | `docker compose up -d --build --wait`: Postgres + app; aplica migrations e seed antes de o app ficar saudável. Não precisa de `npm ci` antes. |
| Derrubar o produto | `npm run down` | `docker compose down -v --remove-orphans`: remove containers, rede e volume (o banco some). |
| Gates | `npm run gates` | lint + typecheck + `npm test` (Vitest, unidade e integração contra um Postgres efêmero via Testcontainers) + build. Exige `npm ci` e Docker acessível. Precisa passar na `main`. |
| Instalar dependências no host | `npm ci` | Só para gates e testes. |
| Testes (Vitest) | `npm test` | Sobe e derruba sozinho um Postgres descartável. |
| Testes E2E (Playwright) | `npm run test:e2e` | Contra o produto no ar; roda na imagem oficial do Playwright. `npm run test:e2e:local` usa o Chromium do host. |
| Lint / typecheck | `npm run lint` · `npm run typecheck` | |
| Migrations | `npm run db:migrate` | Automático na subida. No host, precisa de `DATABASE_URL`. |
| Gerar migration | `npm run db:generate` | `drizzle-kit generate` a partir de `src/db/schema.ts`. |
| Seed | `npm run db:seed` | Idempotente (upsert por e-mail e pelo hash da chave). Automático na subida. |
| Resetar o banco | `npm run db:reset` | Trunca as tabelas da aplicação e roda a seed de novo. |
| Health-check | `GET http://localhost:$APP_PORT/api/health` | 200 `{"status":"ok"}` quando o banco responde. |

### Variáveis de ambiente

| Variável | Padrão | Para quê |
|---|---|---|
| `APP_PORT` | `3000` | Porta do app no host. `$WEB = http://localhost:$APP_PORT`, `$API = $WEB/api/partner`. |
| `DB_PORT` | `5432` | Porta do Postgres no host. |
| `COMPOSE_PROJECT_NAME` | `catraca` | Isola containers e volume de execuções paralelas (worktrees). |
| `DATABASE_URL` | — | Comandos rodados no host: `postgres://catraca:catraca@localhost:$DB_PORT/catraca`. |
| `GATEWAY_DELAY_SCALE` | `1` | Multiplica os atrasos do gateway simulado; só testes automatizados encurtam. |

Exemplo de ambiente isolado: `COMPOSE_PROJECT_NAME=catraca-f03 APP_PORT=3103 DB_PORT=5503 npm run up`.

### Contas da seed

| Papel | Nome | E-mail | Senha |
|---|---|---|---|
| Organizador A | Ana Organizadora | `organizador.a@catraca.local` | `catraca-org-a` |
| Organizador B | Bruno Organizador | `organizador.b@catraca.local` | `catraca-org-b` |
| Participante | Paula Participante | `participante@catraca.local` | `catraca-participante` |

Chave de parceiro (header `X-Api-Key`): `catraca-partner-key-dev`.

## Regras do projeto

- **Nunca commitar na `main`.** Todo trabalho parte da `main` atualizada (`git checkout main &&
  git pull`) numa branch própria (`feat/<Fxx-nome>`, `fix/<assunto>`, `docs/<assunto>`) e chega à
  `main` só por PR. O agente que abriu o PR pode mergeá-lo quando não há problema de integração
  (sem conflito, sem check vermelho ou pendente), com merge commit e nunca com `--admin`.
- **Achados não param a entrega:** desvios do spec, lacunas, soft-fails e notas do avaliador vão
  descritos no `## Findings` do PR e do journal da execução; o pipeline segue e mergeia.
- **Gates verdes:** `npm run gates` precisa passar antes de abrir PR e na `main`.
- **Relatórios são imutáveis:** `eval-report-*.md`, `design-report-*.md` e `orchestration-*.md`
  nunca são editados à mão; cada execução gera um arquivo novo com timestamp.
- **Contrato não se ajusta para passar:** `spec.md`, `plan.md` e `contract.md` não são editados
  para fazer uma avaliação passar; mudança de escopo regenera o trio pelo `spec-writer`.
- **Não inventar requisito:** o que não está no PRD vira `[NEEDS INPUT]`.
- **Documentos em pt-BR;** títulos de seção e labels estruturais podem ficar em inglês.
- **Stack:** TypeScript strict, Next.js (App Router) monolito, PostgreSQL 16 + Drizzle ORM
  (migrations versionadas em `src/db/migrations`), Vitest e Playwright.
- **Lotação sob concorrência (R07):** reserva de vaga é um `UPDATE` condicional atômico numa
  instrução só (ex.: `UPDATE events SET reserved = reserved + 1 WHERE id = $1 AND reserved + 1 <=
  capacity RETURNING ...`). Nunca "ler, conferir e gravar" em passos separados.
- **Gateway simulado:** resolver um pagamento é `UPDATE ... WHERE status = 'pending'`; resposta
  tardia após cancelamento não altera nada (R11).
- **Guardas centralizadas:** `src/proxy.ts` protege `/organizador/*` (visitante → `/entrar?next=…`,
  participante → 403) e `/api/partner/*` (`X-Api-Key`, 401 `{"error":"unauthorized"}`). Rotas novas
  nesses prefixos herdam a proteção; páginas e server actions da área também chamam
  `requireOrganizer()`.
- **Portas por variável:** nenhum serviço tem porta cravada; use `APP_PORT` e `DB_PORT`.

## Convenções de código

- Alias `@/*` → `src/*`.
- IDs: `<prefixo>_<16 caracteres base32 minúsculos>` via `newId()` em `src/lib/ids.ts`
  (`usr_`, `ses_`, `pk_`, `evt_`, `tkt_`, …).
- Datas em `timestamptz`; fuso do app `America/Sao_Paulo`.
- Validação de entrada com `zod` (`src/lib/validation.ts`); formulários por Server Actions +
  `useActionState`.
- Sessão: cookie `catraca_session` (token opaco; o banco guarda só o SHA-256). Helpers em
  `src/server/auth/session.ts`: `getCurrentUser()`, `requireUser()`, `requireOrganizer()`,
  `requireParticipant()`.

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| Brief e enunciado do desafio | `docs/brief.md`, `docs/enunciado.md` |
| PRD do produto | `docs/PRD.md` |
| Estado das features | `docs/prd_progress.json` |
| Plano de execução | `docs/PLANO.md` |
| Spec, plano e contrato de cada feature | `docs/F<NN>-<nome>/spec.md`, `plan.md`, `contract.md` |
| Relatórios de avaliação | `docs/F<NN>-<nome>/eval-report-<ts>.md` (+ `eval-screenshots-<ts>/`) |
| Relatórios de design | `docs/F<NN>-<nome>/design-report-<ts>.md` (+ `design-screenshots-<ts>/`) |
| Journal de orquestração | `docs/F<NN>-<nome>/orchestration-<ts>.md` |
| Skills, hooks e referências do pipeline | `.claude/skills/`, `.claude/hooks/`, `.claude/references/` |
| Schema, migrations e seed | `src/db/schema.ts`, `src/db/migrations/`, `src/db/seed.ts` |
| Guardas de acesso | `src/proxy.ts` |
| Testes | `tests/unit/`, `tests/integration/`, `tests/e2e/`; fixtures em `tests/fixtures/` |
| Ambiente | `docker-compose.yml`, `Dockerfile`, `scripts/docker-entrypoint.sh`, `.env.example` |
