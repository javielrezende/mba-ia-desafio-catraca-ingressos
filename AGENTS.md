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
| Seed | `npm run db:seed` | Idempotente (upsert das contas por e-mail, da chave pelo hash e dos eventos de exemplo pelo id, que voltam ao estado declarado). Automático na subida. |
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

### Eventos da seed

Datas relativas ao momento da seed (fuso `America/Sao_Paulo`). Ids fixos; rodar a seed de novo
devolve cada evento ao estado abaixo. Definidos em `SEED_EVENTS` (`src/db/seed.ts`).

| Handle | Id | Dono | Nome | Local | Início | Lotação | Ocupadas | Preço | Status |
|---|---|---|---|---|---|---|---|---|---|
| `evt-a-rascunho` | `evt_seedarascunho` | A | Ensaio da Ana | Teatro Municipal | +30 dias, 20:00 | 2 | 0 | R$ 100,00 | Rascunho |
| `evt-a-publicado` | `evt_seedapublicado` | A | Show da Ana | Bar do Centro | +30 dias, 21:00 | 2 | 0 | R$ 100,00 | Publicado |
| `evt-a-cancelado` | `evt_seedacancelado` | A | Festa Suspensa | Clube da Esquina | +45 dias, 22:00 | 5 | 0 | R$ 30,00 | Cancelado |
| `evt-a-ocupado` | `evt_seedaocupado` | A | Meetup Lotado | Coworking Central | +20 dias, 19:00 | 3 | 2 | R$ 20,00 | Publicado |
| `evt-a-esgotado` | `evt_seedaesgotado` | A | Sessão Esgotada | Cine Pequeno | +25 dias, 20:00 | 1 | 1 | R$ 40,00 | Publicado |
| `evt-b-publicado` | `evt_seedbpublicado` | B | Workshop do Bruno | Sala Dois | +40 dias, 10:00 | 10 | 0 | R$ 50,00 | Publicado |

### Ingressos da seed

As vagas ocupadas dos eventos de exemplo correspondem a ingressos reais, definidos em
`SEED_TICKETS` (`src/db/seed.ts`): canal de parceiros (`api`), comprador
`comprador.seed@catraca.local`, status `confirmed`. Rodar a seed (subida, `npm run db:seed` ou
`npm run db:reset`) remove qualquer outro ingresso dos eventos de exemplo e devolve estes ao estado
declarado; eventos criados pela interface não são tocados.

| Id | Evento | Código | Valor pago |
|---|---|---|---|
| `tkt_seedmeetup1` | `evt-a-ocupado` | `SEEDMTA2` | R$ 20,00 |
| `tkt_seedmeetup2` | `evt-a-ocupado` | `SEEDMTB3` | R$ 20,00 |
| `tkt_seedesgotado1` | `evt-a-esgotado` | `SEEDESG4` | R$ 40,00 |

### Gateway simulado (cartões de teste)

O resultado depende do final do número do cartão (16 dígitos; espaços são aceitos). Nenhuma chave
de pagamento existe nem é lida. O atraso é sorteado na compra e multiplicado por
`GATEWAY_DELAY_SCALE` (padrão `1`, os tempos do brief; só testes automatizados reduzem).

| Cartão | Resultado | Atraso |
|---|---|---|
| `4000000000000001` | confirmado | 2–4,5 s |
| `4000000000000002` | recusado | 2–4,5 s |
| `4000000000000003` | confirmado | 30–39,5 s |
| `4000000000000004` | recusado | 30–39,5 s |
| qualquer outro final | recusado | 2–4,5 s |

A recusa libera a vaga. O worker roda no próprio processo do app (`src/instrumentation.ts` →
`src/server/gateway/worker.ts`, polling a cada 200 ms).

### API de parceiros (F04)

Base `$API = http://localhost:$APP_PORT/api/partner`. Toda rota exige o header
`X-Api-Key: catraca-partner-key-dev`; toda resposta é `application/json` com
`Cache-Control: no-store`.

| Método e caminho | Sucesso | Corpo de sucesso |
|---|---|---|
| `GET /events` | 200 | Lista de eventos publicados (data de início crescente), cada um com exatamente `id`, `name`, `startsAt`, `priceCents`, `availableSeats` |
| `POST /events/{eventId}/purchases` | 202 | `{"ticketId":"tkt_…","code":"K7Q2M9XA","status":"pending"}` (responde sem esperar o gateway) |
| `GET /tickets/{ticketId}` | 200 | `{"ticketId":…,"code":…,"eventId":…,"status":…,"checkedIn":false}` (ingresso de qualquer canal) |

`startsAt` é ISO 8601 com segundos e o offset do fuso do app: `2027-01-13T21:00:00-03:00`.
O corpo da compra é `{"buyerEmail":"<e-mail>","cardNumber":"<16 dígitos, sem espaços>"}`; o
final do cartão decide o gateway simulado (tabela "Gateway simulado"). A compra pela API nunca é vinculada a
uma conta, mesmo com o e-mail de um participante cadastrado.

```bash
API=http://localhost:3000/api/partner
KEY="X-Api-Key: catraca-partner-key-dev"
curl -s -H "$KEY" $API/events
curl -s -H "$KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}' \
  $API/events/evt_seedapublicado/purchases
curl -s -H "$KEY" $API/tickets/tkt_seedmeetup1
```

Erros (corpo exatamente `{"error":"<código>"}`), na ordem de precedência:

| Ordem | Status | Corpo | Quando |
|---|---|---|---|
| 1 | 401 | `{"error":"unauthorized"}` | Sem `X-Api-Key`, vazio ou chave desconhecida (qualquer rota; antes de tudo) |
| 2 | 422 | `{"error":"invalid_request"}` | Compra com corpo inválido: JSON mal formado, campo faltando, e-mail mal formado, cartão fora de 16 dígitos |
| 3 | 404 | `{"error":"event_not_available"}` | Compra para evento inexistente, em rascunho ou cancelado |
| 4 | 409 | `{"error":"sold_out"}` | Compra para evento publicado sem vaga |
| — | 404 | `{"error":"ticket_not_found"}` | Consulta de ingresso inexistente |
| — | 404 | `{"error":"not_found"}` | Caminho desconhecido sob `/api/partner/` |
| — | 500 | `{"error":"internal_error"}` | Falha inesperada |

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
- **Eventos (F02):** tabela `events` com o ciclo `draft` → `published` → `cancelled` (terminal).
  Evento à venda = `status = 'published'`. O contador `events.reserved` (vagas ocupadas, padrão 0,
  `CHECK reserved <= capacity`) passa a ser movido pela F03; vagas disponíveis = `capacity -
  reserved`. Toda leitura e escrita da área de organizador é escopada pelo dono
  (`src/server/events/events.ts`); não-dono e id inexistente recebem 404 "Evento não encontrado.".
  Editar, publicar e cancelar são `UPDATE`s condicionais únicos (dono + estado no `WHERE`).
- **Ingressos (F03, F06):** tabela `tickets` (`pending` → `confirmed` | `declined` pelo worker;
  `pending` → `cancelled` e `confirmed` → `refunded` pelo cancelamento do evento; `declined`,
  `cancelled` e `refunded` são terminais). A compra é o serviço `purchaseTicket` de
  `src/server/tickets/tickets.ts`, usado pela vitrine e pela API de parceiros (F04): valida o
  cartão, reserva a vaga com o `UPDATE` condicional atômico (que devolve o preço vigente, gravado
  como valor pago) e insere o ingresso `pending` na mesma transação. `events.reserved` = ingressos
  `pending` + `confirmed`. Vagas disponíveis: `availableSeats` de `src/lib/seats.ts`.
- **Check-in (F05):** seção "Check-in" da página de gestão (`/organizador/eventos/<id>`, qualquer
  status do evento), server action `checkInAction` (`src/server/checkin/actions.ts`) e serviço
  `checkInTicket` (`src/server/checkin/checkin.ts`). O registro é a coluna `tickets.checked_in_at`
  (nulo = sem check-in; "passou pelo check-in" = `checked_in_at IS NOT NULL`, lido pela F04 e pela
  F07); o `status` do ingresso nunca muda. "Entrada liberada" é um único `UPDATE ... FROM events`
  condicional (dono + evento `published` + código do evento + `confirmed` + `checked_in_at IS
  NULL`); sem linha, uma leitura sem escrita escolhe a recusa na ordem de R10 ("Ingresso inválido
  para este evento" → "Evento cancelado" → "Ingresso não confirmado" → "Ingresso já utilizado"). As
  mensagens ficam em `CHECKIN_MESSAGES` (`src/lib/validation.ts`). Código normalizado (`trim` +
  maiúsculas); vazio → "Informe o código do ingresso.". Não-dono por envio forçado → "Evento não
  encontrado.". A seed devolve `SEEDMTA2`, `SEEDMTB3` e `SEEDESG4` sem check-in.
- **Envios de participante sob `/organizador/*`:** a guarda responde 403 direto (texto "Acesso
  restrito a organizadores.") a qualquer método diferente de GET/HEAD; o "Sair" do cabeçalho é um
  POST para `/sair` (`src/app/sair/route.ts`), fora do prefixo protegido.
- **Cancelamento e ingressos (F06):** `cancelEvent` roda numa transação: o `UPDATE` condicional do
  evento (que também zera `reserved`) e, só se ele devolver linha, a passagem dos ingressos
  (`settleEventTickets` de `src/server/tickets/cancellation.ts`) — **uma instrução só**:
  `UPDATE tickets SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END
  WHERE event_id = $1 AND status IN ('pending','confirmed')`, para os dois canais; `declined` fica
  como está. Nunca separe em duas instruções (abriria janela de corrida com o worker). O ciclo do
  worker roda depois o varredor `settleCancelledEvents`, que aplica a mesma passagem a resíduos de
  eventos já cancelados. **Toda escrita em `tickets` é condicionada ao status de origem no `WHERE`**
  e, quando também mexe em `events`, trava a linha do evento antes da do ingresso (ordem de locks
  `events` → `tickets`, a mesma da compra, do cancelamento, da recusa do worker e do varredor).
- **API de parceiros (F04):** rotas em `src/app/api/partner/events/route.ts`,
  `src/app/api/partner/events/[eventId]/purchases/route.ts` e
  `src/app/api/partner/tickets/[ticketId]/route.ts`; o catch-all `src/app/api/partner/[...slug]`
  responde 404 `not_found` para o resto. Casos de uso em `src/server/partner/partner-api.ts`
  (sem `Request`/`Response`), respostas e códigos de erro em `src/server/partner/http.ts`, corpo
  da compra em `parsePartnerPurchase` (`src/lib/validation.ts`, cartão estrito `^\d{16}$`),
  `startsAt` por `formatIsoOffset` (`src/lib/datetime.ts`). A compra chama `purchaseTicket` com
  `channel: "api"`. A coluna `tickets.checked_in_at` (migration `0003`) é lida como `checkedIn`;
  quem a grava é a F05.
- **Painel do evento (F07):** seção "Painel" da página de gestão (`/organizador/eventos/<id>`, só
  o organizador dono, qualquer status do evento). `getEventPanel(organizerId, eventId)` em
  `src/server/panel/panel.ts` lê os seis números numa **única instrução SQL** (`events LEFT JOIN
  tickets` com `COUNT(*) FILTER`/`SUM(...) FILTER` por status, filtrada também pelo dono; `null`
  fora do dono). Definições: **Confirmados** = ingressos `confirmed` (dos dois canais, com ou sem
  check-in); **Pendentes** = `pending`; **Check-ins** = `confirmed` com `checked_in_at` preenchido
  (estornado deixa de contar); **Vagas disponíveis** = `max(0, lotação − Confirmados − Pendentes)`,
  zero em evento cancelado e a lotação em rascunho (`panelAvailableSeats`, regra própria do painel;
  o `availableSeats()` da vitrine/API não muda); **Receita** = soma de `tickets.price_cents` (valor
  pago em cada compra, nunca o preço atual) dos `confirmed`, em `formatBRL`; **Estornados** =
  `refunded`. Recusados e cancelados não têm número nem somam. Atualiza ao recarregar a página.
  Componente em `src/components/event-panel.tsx`, com `data-testid` `panel-confirmed`,
  `panel-pending`, `panel-checkins`, `panel-available`, `panel-revenue`, `panel-refunded`.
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
| Relatório de aceite (Fluxo do avaliador ponta a ponta) | `docs/aceite/relatorio-aceite-<data>.md` |
| Skills, hooks e referências do pipeline | `.claude/skills/`, `.claude/hooks/`, `.claude/references/` |
| Schema, migrations e seed | `src/db/schema.ts`, `src/db/migrations/`, `src/db/seed.ts` |
| Guardas de acesso | `src/proxy.ts` |
| Área de organizador | `/organizador` (lista), `/organizador/eventos/novo` (criar), `/organizador/eventos/<id>` (gestão, check-in e painel; `?cancelar=1` abre a confirmação) |
| Painel do evento | `src/server/panel/panel.ts` (consulta agregada), `src/components/event-panel.tsx` (apresentação) |
| Check-in | `src/server/checkin/checkin.ts` (serviço), `src/server/checkin/actions.ts` (server action), `src/app/organizador/eventos/[id]/check-in-form.tsx` (formulário) |
| Vitrine e compra | `/` (vitrine), `/eventos/<id>` (página pública e compra; 404 fora de venda), `/meus-ingressos` (ingressos da vitrine do participante; `?compra=<id>` mostra o aviso de compra registrada) |
| Ingressos, gateway e worker | `src/server/tickets/`, `src/server/storefront/storefront.ts`, `src/server/gateway/`, `src/instrumentation.ts` |
| Eventos: domínio e server actions | `src/server/events/events.ts`, `src/server/events/actions.ts` |
| Dinheiro e data (pt-BR) | `src/lib/money.ts` (`formatBRL`, `parseBRLToCents`), `src/lib/datetime.ts` (`formatDateTime`, `parseLocalDateTime`) |
| Testes | `tests/unit/`, `tests/integration/`, `tests/e2e/`; fixtures em `tests/fixtures/` |
| Ambiente | `docker-compose.yml`, `Dockerfile`, `scripts/docker-entrypoint.sh`, `.env.example` |
