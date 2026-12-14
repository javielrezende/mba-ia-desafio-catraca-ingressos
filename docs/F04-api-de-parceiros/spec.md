# Spec: API de parceiros

## 1. Technical Overview

**What.** A F04 implementa as três rotas da API de parceiros, com o contrato fixado pelo brief
(`docs/brief.md`, seção "API de parceiros (contrato fixo)"): `GET /api/partner/events` lista os
eventos à venda com `id`, `name`, `startsAt`, `priceCents` e `availableSeats`;
`POST /api/partner/events/{eventId}/purchases` compra um ingresso e responde 202 com `ticketId`,
`code` e `status` `pending`; `GET /api/partner/tickets/{ticketId}` consulta qualquer ingresso, de
qualquer canal, com `ticketId`, `code`, `eventId`, `status` e `checkedIn`. A autenticação por
`X-Api-Key` já existe desde a F01 (`src/proxy.ts`, 401 `{"error":"unauthorized"}`) e roda antes
de qualquer rota; a F04 só substitui o fallback 404 `not_found` pelas rotas reais.

**Why.** A F04 é o segundo canal de venda sobre a mesma lotação. O risco central (RK01, RK02,
RK05) é divergir da vitrine ou da interface fixa. Por isso a compra não tem implementação própria:
o route handler valida o corpo e chama o mesmo serviço `purchaseTicket` da F03, com
`channel: "api"`, que reserva a vaga com o `UPDATE` condicional atômico em `events.reserved` e
insere o ingresso `pending` na mesma transação. A rajada de 30 compras simultâneas para lotação 5
(RNF01) cai inteira nesse `UPDATE`, que serializa as reservas no Postgres sem lock explícito. O
gateway simulado e o worker da F03 resolvem os ingressos da API exatamente como os da vitrine
(RF04.5), porque o resultado e o vencimento já são gravados na compra.

**Precedência dos erros.** A ordem é fixada pela fonte e implementada em camadas: (1) chave,
no `src/proxy.ts`; (2) corpo, no route handler, antes de tocar no evento — campo faltando,
e-mail mal formado ou cartão sem 16 dígitos → 422 `invalid_request`; (3) evento inexistente, em
rascunho ou cancelado → 404 `event_not_available`; (4) evento publicado sem vaga → 409
`sold_out`. As etapas 3 e 4 vêm do `reason` que o serviço da F03 já classifica nessa ordem
(BR-06 da F03).

**Scope.**

**Included:**
- Rota `GET /api/partner/events`: eventos `published`, por data de início crescente, cada um com
  exatamente as cinco chaves do contrato; `startsAt` em ISO 8601 com o offset do fuso do app;
  `availableSeats` pelo `availableSeats` da F03 (R05).
- Rota `POST /api/partner/events/{eventId}/purchases`: validação do corpo (`buyerEmail`,
  `cardNumber`) antes de qualquer leitura do evento; compra pelo serviço da F03 com canal `api`;
  202 com exatamente `ticketId`, `code` e `status`; erros 422/404/409 com o corpo exato.
- Rota `GET /api/partner/tickets/{ticketId}`: qualquer ingresso, de qualquer canal, com exatamente
  `ticketId`, `code`, `eventId`, `status` (valor em inglês) e `checkedIn`; 404 `ticket_not_found`.
- Coluna `tickets.checked_in_at` (registro de check-in, nula enquanto ninguém fez check-in), lida
  como `checkedIn`; migration versionada. A F04 só lê a coluna; quem a preenche é a F05.
- Formatação de data ISO 8601 com offset no fuso `America/Sao_Paulo`.
- Mensagens e códigos de erro da API num único lugar, com corpo byte a byte.
- Atualização do teste E2E da guarda de parceiro (hoje espera `not_found` com chave válida) e
  da documentação (`AGENTS.md`, `README.md`) com as três rotas, exemplos `curl` e a tabela de
  erros.

**Deferred:** nenhum (o PRD não divide a F04 em Core/Full).

**Excluded:**
- Autenticação por chave (F01, já entregue no `src/proxy.ts`; a F04 não a altera).
- Registro do check-in (F05): a F04 lê `checked_in_at`, mas nunca o escreve.
- Passagem dos ingressos a `cancelled`/`refunded` no cancelamento do evento (F06): a consulta só
  devolve o status gravado, qualquer que seja.
- Painel do evento (F07).
- Vínculo de compra da API com conta de participante (D04, A08): nunca existe.
- Gestão de chaves de parceiro (criação, rotação, revogação) e limite de requisições: fora do PRD.

**Input contracts (Consumes):**
- F01: chave de parceiro da seed (`catraca-partner-key-dev`, guardada como SHA-256 em
  `partner_keys`) e a guarda `src/proxy.ts` para `/api/partner/*`.
- F02: tabela `events` (`id`, `name`, `starts_at`, `price_cents`, `status`, `capacity`,
  `reserved`); regra "à venda = `status = 'published'`"; cancelamento irreversível.
- F03: `listEventsOnSale()` (`src/server/storefront/storefront.ts`), `availableSeats()`
  (`src/lib/seats.ts`), `purchaseTicket()` (`src/server/tickets/tickets.ts`) com
  `{ ok, ticket } | { ok: false, reason }`, tabela `tickets` e o worker do gateway simulado.

**Output contracts (Provides):**
- Ingressos vendidos pela API: `tickets.channel = 'api'`, `buyer_email` normalizado,
  `buyer_user_id` nulo, na mesma lotação dos da vitrine (usado pela F07).
- As três rotas com a interface fixa, que o Fluxo do avaliador exercita pela linha de comando.

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | Toda rota sob `/api/partner/` exige `X-Api-Key` igual a uma chave cadastrada; sem o header, com valor vazio ou com chave desconhecida → 401 com o corpo exato `{"error":"unauthorized"}`, antes de qualquer validação de corpo ou leitura de evento. A guarda é a do `src/proxy.ts` (F01) e não muda | RF04.1 | As três rotas, sem chave e com chave errada, inclusive com corpo inválido |
| BR-02 | `GET /api/partner/events` → 200 com um array JSON. Entram só eventos com `status = 'published'`, ordenados por `starts_at` crescente (desempate por `created_at`). Cada item tem exatamente, nesta ordem, `id` (string), `name` (string), `startsAt` (string), `priceCents` (inteiro) e `availableSeats` (inteiro). Evento publicado sem vaga aparece com `availableSeats` 0 | RF04.2 (R02, R05) | Rascunho e cancelado ausentes; chaves exatas; esgotado presente com 0 |
| BR-03 | `startsAt` é o instante de início no fuso `America/Sao_Paulo`, no formato `YYYY-MM-DDTHH:mm:ss±HH:MM` (ex.: `2026-12-05T21:00:00-03:00`), igual ao exemplo do brief | RF04.2 + `docs/brief.md` | Evento das 21:00 → `…T21:00:00-03:00` |
| BR-04 | `availableSeats` = `availableSeats(event)` da F03: `capacity - reserved` para publicado; o mesmo número da vitrine | RF04.2 (R05) | Vitrine e listagem mostram o mesmo número |
| BR-05 | O corpo da compra é validado antes de qualquer leitura do evento. Corpo válido = objeto JSON com `buyerEmail` string que, após `trim` e minúsculas, é um e-mail válido de até 254 caracteres, e `cardNumber` string com exatamente 16 dígitos (`^\d{16}$`, sem espaços). Corpo ausente, JSON mal formado, não-objeto, campo faltando, `null`, tipo diferente de string, e-mail mal formado ou cartão fora de 16 dígitos → 422 com o corpo exato `{"error":"invalid_request"}`, sem criar ingresso nem ocupar vaga. Campos extras são ignorados | RF04.3 + `docs/brief.md` | `"123"`, 15 dígitos, `"ana-example.com"`, sem um dos campos |
| BR-06 | Precedência fixa: chave (401) → corpo (422) → evento (404) → vaga (409). Corpo inválido para evento inexistente responde 422; evento cancelado que estava cheio responde 404 | RF04.3 + `docs/brief.md` | Um caso por fronteira |
| BR-07 | Corpo válido: o handler chama `purchaseTicket({ eventId, channel: "api", buyerEmail, cardNumber })`. `ok: true` → 202 com exatamente, nesta ordem, `ticketId` (id do ingresso), `code` (código de 8 caracteres) e `status` `"pending"`. `reason = "event_not_available"` → 404 `{"error":"event_not_available"}`; `reason = "sold_out"` → 409 `{"error":"sold_out"}`; `reason = "invalid_card"` (inalcançável depois do BR-05) → 422 `{"error":"invalid_request"}` | RF04.3 (R02, R06, R07) | 202 imediato, inclusive com `0003`; 404 para inexistente, rascunho e cancelado; 409 para esgotado |
| BR-08 | A compra é respondida sem esperar o gateway: o handler só espera a transação da reserva e do `INSERT` | RF04.3 (R06), RNF02 | Cartão `0003` responde 202 em menos de 2 s |
| BR-09 | Compras pela API e pela vitrine disputam o mesmo `events.reserved`, no mesmo `UPDATE` condicional atômico da F03; as vagas ocupadas nunca passam da lotação, nem com compras simultâneas pelos dois canais. 30 compras simultâneas numa lotação 5 resultam em exatamente 5 respostas 202 e 25 respostas 409, em qualquer rodada com evento novo | RF04.4 (R07), RNF01 | Rajada de 30 em duas rodadas; rajada mista vitrine + API |
| BR-10 | Ingressos da API passam pelo mesmo gateway simulado e pelo mesmo worker: `0001` → `confirmed` em até 5 s; `0004` → `pending` até 30 s e `declined` até 40 s, com a vaga liberada; demais finais conforme a tabela da F03 | RF04.5 (R08) | Consulta do ingresso e `availableSeats` ao longo do tempo |
| BR-11 | `GET /api/partner/tickets/{ticketId}` → 200 com exatamente, nesta ordem, `ticketId`, `code`, `eventId`, `status` (`pending` \| `confirmed` \| `declined` \| `cancelled` \| `refunded`) e `checkedIn` (boolean, `checked_in_at IS NOT NULL`), para ingresso de qualquer canal. Id inexistente (ou com mais de 100 caracteres) → 404 `{"error":"ticket_not_found"}` | RF04.6 (R09) | Ingresso da seed, da vitrine e da API; id inexistente |
| BR-12 | Ingresso da API grava `channel = 'api'`, `buyer_user_id` nulo e `buyer_email` normalizado; nunca aparece em "Meus ingressos", mesmo com o e-mail de um participante cadastrado | RF04.7 (A08, D04) | Compra com `participante@catraca.local` ausente de "Meus ingressos" de Paula |
| BR-13 | Toda resposta da API é JSON (`Content-Type: application/json`), sem cache (`Cache-Control: no-store`), e os corpos de erro são exatamente `{"error":"<código>"}`, sem espaços nem campos extras | Fixed External Interface | Comparação byte a byte |

**UX Flows:**

O PRD descreve a experiência do parceiro pela linha de comando (bloco `Experience`); não há tela.

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Listar e comprar | Parceiro com a chave | `GET /events` → escolhe um `id` → `POST /events/{id}/purchases` com `buyerEmail` e `cardNumber` | 202 com `ticketId`, `code` e `pending` |
| Acompanhar o pagamento | Parceiro com um `ticketId` | `GET /tickets/{ticketId}` repetido | `status` passa a `confirmed` ou `declined` |
| Erro de chamada | Chave, corpo, evento ou vaga inválidos | — | Status HTTP e corpo de erro fixos (BR-06) |

**NFRs aplicáveis:**
- RNF01 (lotação sob concorrência): BR-09 — a compra da API é o `purchaseTicket` da F03, cuja
  reserva é uma instrução única condicional, com o `CHECK (reserved <= capacity)` da F02 como
  defesa em profundidade. O pool do `pg` (10 conexões) só enfileira as transações excedentes, sem
  afetar a correção. Teste de integração repete a rajada em duas rodadas.
- RNF02 (resposta sem esperar o gateway): BR-08.
- RNF03 (confirmado em até 5 s com `0001`): herdado do worker da F03 (atraso rápido em
  [2000, 4500] ms × escala, polling de 200 ms).
- RNF07 (pagamento simulado por padrão): a F04 não lê nenhuma chave de pagamento nem altera
  `GATEWAY_DELAY_SCALE`.
- RNF09 (status atualizado): as rotas são `dynamic = "force-dynamic"` e respondem
  `Cache-Control: no-store`; cada consulta lê o banco.

## 3. Architecture Impact

Componentes afetados:

- `src/app/api/partner/events/route.ts`, `src/app/api/partner/events/[eventId]/purchases/route.ts`,
  `src/app/api/partner/tickets/[ticketId]/route.ts`: as três rotas (novas). O catch-all
  `src/app/api/partner/[...slug]/route.ts` continua respondendo 404 `not_found` para qualquer
  outro caminho sob `/api/partner/`.
- `src/server/partner/partner-api.ts`: casos de uso da API (listar, comprar, consultar), sem
  conhecer `Request`/`Response`.
- `src/server/partner/http.ts`: respostas JSON, corpos de erro e leitura segura do corpo.
- `src/lib/validation.ts`: schema do corpo da compra.
- `src/lib/datetime.ts`: `formatIsoOffset`.
- `src/server/tickets/tickets.ts`: leitura de um ingresso pelo id.
- `src/db/schema.ts`, `src/db/migrations/0003_*.sql`: coluna `checked_in_at`.
- `src/proxy.ts`: sem mudança (a guarda de chave continua lá).

```mermaid
graph TD
    P[Parceiro via curl] --> PX["src/proxy.ts (X-Api-Key, F01)"]
    PX -->|401 unauthorized| P
    PX --> R1["GET /api/partner/events"]
    PX --> R2["POST /api/partner/events/[eventId]/purchases"]
    PX --> R3["GET /api/partner/tickets/[ticketId]"]
    R1 --> SVC["src/server/partner/partner-api.ts"]
    R2 --> SVC
    R3 --> SVC
    SVC --> VAL["src/lib/validation.ts: parsePartnerPurchase"]
    SVC --> SF["listEventsOnSale (F03)"]
    SVC --> SEATS["availableSeats (F03)"]
    SVC --> BUY["purchaseTicket channel api (F03)"]
    SVC --> TK["getTicketById"]
    BUY --> DB[("Postgres: events, tickets")]
    SF --> DB
    TK --> DB
    WRK["worker do gateway (F03)"] --> DB
    F07["F07: painel"] -.->|"lê tickets channel api"| DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Onde fica a autenticação | Mantida no `src/proxy.ts` (F01), que já responde 401 antes de qualquer rota sob `/api/partner/` | Repetir a checagem em cada route handler | A precedência "chave antes de tudo" vale por construção, inclusive para caminhos desconhecidos; os testes de integração dos handlers não exercitam a chave (ela é coberta no E2E) |
| Compra da API | Reusar `purchaseTicket` da F03 com `channel: "api"` | Implementar a reserva no route handler | Uma única implementação da lotação para os dois canais (RK02); o handler fica com validação e tradução de `reason` para HTTP |
| Validação do corpo | No handler, antes do serviço, com `zod`; o handler lê o corpo como texto e faz `JSON.parse`, sem depender do `Content-Type` | Usar `request.json()` e exigir `Content-Type: application/json` | Corpo JSON válido com `Content-Type` ausente é aceito (o brief não fixa 415); qualquer falha de leitura vira 422 (BR-05) |
| Cartão na API | Estrito: `^\d{16}$`, sem espaços | Aceitar espaços como a vitrine (A-06 da F03) | O contrato fixo fala em "16 dígitos" num campo JSON; espaços são tratados como corpo inválido |
| Formato de `startsAt` | ISO 8601 com segundos e offset do fuso do app (`-03:00`), como o exemplo do brief | `toISOString()` em UTC (`…Z`) | Fica idêntico ao exemplo do contrato fixo; exige um formatador com offset em `src/lib/datetime.ts` |
| Ordem das chaves nas respostas | Objetos montados explicitamente na ordem do brief | Serializar a linha do banco | Corpos previsíveis e comparáveis com o exemplo; nenhuma coluna interna vaza |
| `checkedIn` | Coluna nova `tickets.checked_in_at timestamptz NULL`, criada pela F04 e lida como `checked_in_at IS NOT NULL`; a F05 a preenche no "Entrada liberada" | Devolver `false` fixo até a F05 | A consulta reflete o check-in assim que a F05 grava o registro, sem retrabalho na F04; o custo é uma migration idêntica à que a spec da F05 (mesma wave) também cria, resolvida na integração conforme A-07 |
| Serialização dos erros | `Response.json({ error: code }, { status })` a partir de uma tabela única de códigos | Montar strings à mão em cada rota | Corpo byte a byte garantido (`{"error":"sold_out"}`) e um só lugar para os códigos |
| Erro inesperado | 500 `{"error":"internal_error"}` com log no servidor | Deixar o Next responder a página de erro HTML | O parceiro sempre recebe JSON; o código não é fixado pelo brief |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Quality gate único `npm run gates` (lint + typecheck + Vitest + build), o mesmo das F01–F03 | Wrapper detectado no `package.json` | Auto-Accept: esclarecimento de quality gates (gates detectados) |
| A-02 | Superfícies do contrato: `HTTP API` (as três rotas), `Worker` (resolução assíncrona do pagamento dos ingressos da API) e `E2E` (vínculo com "Meus ingressos", lotação compartilhada com a vitrine, ciclo de publicação/cancelamento e chave da seed após derrubar e subir). Sem `## Service`: a F04 não expõe interface programática a outra feature | Sinais no PRD (Capabilities, Experience, Provides) | Auto-Accept: conjunto de superfícies do contrato ambíguo |
| A-03 | A listagem é ordenada por data de início crescente (desempate pela criação), a mesma ordem da vitrine | O brief não fixa ordem | Auto-Accept: especificações parciais do PRD |
| A-04 | `buyerEmail` é normalizado (`trim` + minúsculas) e validado com a mesma regra de e-mail do cadastro (`z.email`, até 254 caracteres) | O brief diz só "e-mail mal formado" | Auto-Accept: especificações parciais do PRD |
| A-05 | Corpo JSON válido sem `Content-Type: application/json` é aceito; corpo acima de 16 KiB é tratado como inválido (422) | O brief mostra o header, mas não fixa erro para a ausência | Auto-Accept: decisões técnicas com clara recomendação |
| A-06 | `eventId` e `ticketId` com mais de 100 caracteres são tratados como inexistentes (404 do respectivo código), sem consulta ao banco | Limite já usado pela F03 em `purchaseTicket` e `getEventOnSale` | Auto-Accept: decisões técnicas com clara recomendação |
| A-07 | A coluna `tickets.checked_in_at timestamptz NULL` é a mesma que a spec da F05 (irmã na wave 4) define como dona do registro de check-in, com a mesma migration (`ALTER TABLE tickets ADD COLUMN checked_in_at timestamptz`). A F04 a cria na própria migration `0003` só se ela ainda não existir na `main` quando a branch for criada. Na integração, fica uma única coluna, uma única linha no `src/db/schema.ts` e uma única migration: a branch que integra depois descarta a própria migration da coluna (idêntica) e, se tiver outra mudança de schema, regenera a migration com o próximo índice. A F04 nunca grava a coluna; o reset dela na seed é da F05 | F04 e F05 rodam em paralelo na wave 4; a F04 precisa ler o registro para `checkedIn` sem depender da F05 (fora do fecho) | Auto-Accept: decisões técnicas com clara recomendação |
| A-08 | Caminhos desconhecidos sob `/api/partner/` (com chave válida) continuam 404 `{"error":"not_found"}` pelo catch-all da F01; métodos não exportados nas três rotas respondem 405 (padrão do Next.js) | O brief só define as três rotas | Auto-Accept: decisões técnicas com clara recomendação |
| A-09 | Nenhum dado novo de seed: a listagem e a consulta usam os eventos e ingressos de exemplo da F03 (`tkt_seedmeetup1`, código `SEEDMTA2`, etc.) | O contrato só precisa do estado já semeado | Auto-Accept: decisões técnicas com clara recomendação |
| A-10 | Fixtures, seeding e configuração de teste seguem as convenções dos contratos F01–F03: estado persistente pela seed (`src/db/seed.ts`) e por eventos criados na página de gestão; nenhum arquivo em `tests/fixtures/` (os corpos JSON são inline) | Convenções existentes | Auto-Accept: decisões técnicas com clara recomendação |
| A-11 | Ingresso de compra aceita pela API com cartão de final `0003`/`0004` mantém o status gravado pela F03; a F04 não reescreve status | RF04.5 | PRD |

**Restrições de produto (PRD Seções 8 e 10):** D01 → a compra da API ocupa a vaga ao nascer
`pending`; D04 → ingressos da API nunca ficam ligados a conta (`buyer_user_id` nulo, check
`tickets_buyer_check` da F03); D07 → só o gateway simulado. RK01 → reserva atômica herdada e teste
de rajada em duas rodadas; RK02 → mesmo serviço de compra nos dois canais; RK05 → corpos e status
comparados byte a byte nos testes.

## 5. Component Overview

**Rotas (App Router, route handlers):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/app/api/partner/events/route.ts` | Novo | Listagem | `GET` → `listPartnerEvents()`; `dynamic = "force-dynamic"` |
| `src/app/api/partner/events/[eventId]/purchases/route.ts` | Novo | Compra | `POST` → lê o corpo com `readJsonBody`, chama `purchaseForPartner(eventId, body)` e devolve 202/422/404/409 |
| `src/app/api/partner/tickets/[ticketId]/route.ts` | Novo | Consulta | `GET` → `getPartnerTicket(ticketId)` → 200 ou 404 |
| `src/app/api/partner/[...slug]/route.ts` | Modificado | Fallback | Só o comentário: as três rotas reais têm precedência; o resto continua 404 `not_found` |

**Domínio e utilitários:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/server/partner/partner-api.ts` | Novo | Casos de uso da API | `listPartnerEvents()` → `PartnerEvent[]`; `purchaseForPartner(eventId, body)` → `{ status: 202, body: PartnerPurchase } \| { status: 422 \| 404 \| 409, error }`; `getPartnerTicket(id)` → `PartnerTicket \| null`; mapeamento `reason` → HTTP (BR-07) |
| `src/server/partner/http.ts` | Novo | HTTP da API | `PARTNER_ERRORS` (`unauthorized`, `invalid_request`, `event_not_available`, `sold_out`, `ticket_not_found`, `internal_error`); `partnerJson(body, status)` e `partnerError(code, status)` com `Cache-Control: no-store`; `readJsonBody(request)` (texto até 16 KiB → `JSON.parse`, `{ ok: false }` em qualquer falha) |
| `src/lib/validation.ts` | Modificado | Validação | `partnerPurchaseSchema` e `parsePartnerPurchase(raw)` → `{ ok: true, buyerEmail, cardNumber } \| { ok: false }` (BR-05) |
| `src/lib/datetime.ts` | Modificado | Datas | `formatIsoOffset(date)` → `"2026-12-05T21:00:00-03:00"` no fuso do app (BR-03) |
| `src/server/tickets/tickets.ts` | Modificado | Ingressos | `getTicketById(id)` → `{ id, code, eventId, status, checkedInAt } \| null` |

**Banco:**

| Migration File | Tables Afetadas | Operação | Notas |
|----------------|-----------------|-----------|-------|
| `src/db/migrations/0003_<nome>.sql` | `tickets` | ALTER (ADD COLUMN) | `checked_in_at timestamptz NULL`; gerada por `npm run db:generate` a partir de `src/db/schema.ts` (ver A-07) |

**Testes e documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/unit/partner-validation.test.ts` | Novo | Corpo da compra | Casos válidos e inválidos de BR-05 |
| `tests/unit/datetime.test.ts` | Modificado | Datas | `formatIsoOffset` |
| `tests/integration/partner-api.test.ts` | Novo | Handlers | Chama `GET`/`POST` exportados das rotas com `Request` e confere status e corpo exatos |
| `tests/integration/partner-burst.test.ts` | Novo | Concorrência | 30 `POST` simultâneos numa lotação 5, duas rodadas; rajada mista com o canal `storefront` |
| `tests/e2e/partner-guard.spec.ts` | Modificado | Guarda | Com chave válida, as três rotas deixam de responder `not_found` |
| `tests/e2e/partner-api.spec.ts` | Novo | E2E | Listagem, compra, consulta, vínculo com "Meus ingressos" e lotação compartilhada com a vitrine |
| `tests/e2e/helpers.ts` | Modificado | Helpers | `partnerRequest(request, method, path, body?)` com a chave da seed |
| `AGENTS.md`, `README.md` | Modificado | Documentação | Três rotas com exemplo `curl`, tabela de erros e precedência, formato de `startsAt`, onde ficam os arquivos da F04 |

## 6. API Contracts

Base: `$API = http://localhost:$APP_PORT/api/partner`. Autenticação em todas as rotas: header
`X-Api-Key` com a chave da seed `catraca-partner-key-dev` (BR-01). Toda resposta é
`application/json` com `Cache-Control: no-store`.

**Endpoint: Listar eventos à venda**
- **Method:** GET
- **Path:** `/api/partner/events`
- **Authentication:** `X-Api-Key`

**Response (Success - 200):** array de objetos.

| Field | Type | Description |
|-------|------|-------------|
| `id` | `string` | Id do evento (`evt_…`) |
| `name` | `string` | Nome |
| `startsAt` | `string` | Início, ISO 8601 com offset do fuso do app |
| `priceCents` | `integer` | Preço vigente em centavos |
| `availableSeats` | `integer` | Vagas disponíveis (R05) |

**Exemplo de Response:**
```json
[
  {
    "id": "evt_seedapublicado",
    "name": "Show da Ana",
    "startsAt": "2027-01-12T21:00:00-03:00",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

**Endpoint: Comprar um ingresso**
- **Method:** POST
- **Path:** `/api/partner/events/{eventId}/purchases`
- **Authentication:** `X-Api-Key`

**Request:**

| Field | Type | Required | Validation | Description |
|-------|------|----------|------------|-------------|
| `buyerEmail` | `string` | Sim | e-mail válido após `trim` + minúsculas, até 254 caracteres | E-mail do comprador (não vincula conta) |
| `cardNumber` | `string` | Sim | `^\d{16}$` | Número do cartão; o final decide o gateway simulado |

**Exemplo de Request:**
```json
{ "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }
```

**Response (Success - 202):**

| Field | Type | Description |
|-------|------|-------------|
| `ticketId` | `string` | Id do ingresso (`tkt_…`) |
| `code` | `string` | Código de 8 caracteres (`[A-HJ-NP-Z2-9]{8}`) |
| `status` | `string` | Sempre `"pending"` |

**Exemplo de Response:**
```json
{ "ticketId": "tkt_51xqk3m9q2x7a4b8", "code": "K7Q2M9XA", "status": "pending" }
```

**Endpoint: Consultar um ingresso**
- **Method:** GET
- **Path:** `/api/partner/tickets/{ticketId}`
- **Authentication:** `X-Api-Key`

**Response (Success - 200):**

| Field | Type | Description |
|-------|------|-------------|
| `ticketId` | `string` | Id do ingresso |
| `code` | `string` | Código |
| `eventId` | `string` | Id do evento |
| `status` | `string` | `pending` \| `confirmed` \| `declined` \| `cancelled` \| `refunded` |
| `checkedIn` | `boolean` | `true` se o ingresso já passou pelo check-in |

**Exemplo de Response:**
```json
{ "ticketId": "tkt_seedmeetup1", "code": "SEEDMTA2", "eventId": "evt_seedaocupado", "status": "confirmed", "checkedIn": false }
```

**Error Codes (corpo exato `{"error":"<code>"}`):**

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `unauthorized` | 401 | Sem `X-Api-Key`, vazio ou chave desconhecida (todas as rotas; precede tudo) |
| `invalid_request` | 422 | Compra: corpo inválido (campo faltando, e-mail mal formado, cartão sem 16 dígitos, JSON inválido); precede 404 e 409 |
| `event_not_available` | 404 | Compra: evento inexistente, em rascunho ou cancelado; precede 409 |
| `sold_out` | 409 | Compra: evento publicado sem vaga |
| `ticket_not_found` | 404 | Consulta: ingresso inexistente |
| `not_found` | 404 | Caminho desconhecido sob `/api/partner/` (catch-all da F01) |
| `internal_error` | 500 | Falha inesperada (não fixado pelo brief) |

## 7. Data Model

A F04 não cria tabelas. Ela grava em `tickets` pelo serviço da F03 (canal `api`) e acrescenta
uma coluna para o registro de check-in.

**Table: `tickets` (coluna nova)**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `checked_in_at` | `timestamptz` | Sim | `NULL` | Momento do check-in ("Entrada liberada", F05); nulo = sem check-in. A F04 lê como `checkedIn` |

**Indexes:** nenhum novo (a consulta é por `id`, chave primária).

**Constraints:** nenhuma nova. As da F03 continuam valendo para os ingressos da API, em especial
`tickets_buyer_check` (`(channel = 'storefront') = (buyer_user_id IS NOT NULL)`).

**Exemplo de Migration:**
```sql
ALTER TABLE tickets ADD COLUMN checked_in_at timestamptz;
```

**Leituras e escritas de referência (forma, não código):**
- Listagem: `SELECT id, name, starts_at, price_cents, capacity, reserved, status FROM events WHERE status = 'published' ORDER BY starts_at, created_at` (via `listEventsOnSale`).
- Compra: as duas escritas da F03 (`UPDATE events … reserved = reserved + 1 WHERE id = $1 AND status = 'published' AND reserved < capacity RETURNING price_cents` e `INSERT INTO tickets … channel = 'api', buyer_user_id = NULL`).
- Consulta: `SELECT id, code, event_id, status, checked_in_at FROM tickets WHERE id = $1`.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Sem chave, chave vazia ou desconhecida | `isValidPartnerKey` no `src/proxy.ts` | Nada é lido nem gravado | 401 `{"error":"unauthorized"}` | `unauthorized` |
| Corpo ausente, JSON mal formado, não-objeto ou acima de 16 KiB | `readJsonBody` | Nenhuma leitura do evento; nada gravado | 422 `{"error":"invalid_request"}` | `invalid_request` |
| Campo faltando, `null` ou de tipo errado | `parsePartnerPurchase` | Idem | 422 | `invalid_request` |
| E-mail mal formado | `parsePartnerPurchase` | Idem | 422 | `invalid_request` |
| Cartão fora de `^\d{16}$` (inclusive com espaços) | `parsePartnerPurchase` | Idem; nenhuma vaga ocupada | 422 | `invalid_request` |
| Corpo inválido para evento inexistente | Validação antes do serviço | Idem (precedência) | 422 | `invalid_request` |
| Evento inexistente, rascunho, cancelado ou id com mais de 100 caracteres | `reason = "event_not_available"` | Nenhum ingresso; nenhuma vaga ocupada | 404 `{"error":"event_not_available"}` | `event_not_available` |
| Evento cancelado que estava cheio | `UPDATE` de reserva sem linha + leitura: não publicado | Idem (precedência sobre 409) | 404 | `event_not_available` |
| Evento publicado sem vaga, inclusive na rajada | `UPDATE` de reserva sem linha + leitura: publicado | Nenhum ingresso | 409 `{"error":"sold_out"}` | `sold_out` |
| Ingresso inexistente ou id com mais de 100 caracteres | `getTicketById` devolve `null` | — | 404 `{"error":"ticket_not_found"}` | `ticket_not_found` |
| Caminho desconhecido sob `/api/partner/` | Catch-all da F01 | — | 404 `{"error":"not_found"}` | `not_found` |
| Método não suportado numa das três rotas | Next.js | — | 405 | - |
| Colisão de código esgotou as tentativas, ou falha do banco | Exceção no serviço | Transação desfeita (a vaga não fica presa); log | 500 `{"error":"internal_error"}` | `internal_error` |
| Pagamento recusado | Worker da F03 | Ingresso `declined`; vaga liberada | Consulta mostra `declined`; `availableSeats` sobe 1 | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o contrato aprovado por avaliação
independente, com o gateway no modo padrão (`GATEWAY_DELAY_SCALE` não definido). A rajada de 30
compras é repetida em eventos novos (Seção 12: "a rajada do RNF01 repetida várias vezes"). Os
testes automatizados podem encurtar o atraso com `GATEWAY_DELAY_SCALE` ou chamando
`resolveDuePayments(now)` com um relógio adiantado.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/unit/partner-validation.test.ts` | Unit | `parsePartnerPurchase` | 100% |
| `tests/unit/datetime.test.ts` | Unit | `formatIsoOffset` | 100% |
| `tests/integration/partner-api.test.ts` | Integration | Handlers das três rotas + `partner-api.ts` | 90% |
| `tests/integration/partner-burst.test.ts` | Integration | Rajada pelo handler de compra | — |
| `tests/e2e/partner-guard.spec.ts` | E2E (Playwright, `request`) | Guarda de chave nas três rotas | — |
| `tests/e2e/partner-api.spec.ts` | E2E (Playwright) | Fluxos pela API e pela interface | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `parsePartnerPurchase aceita e-mail e cartão válidos` | Corpo válido | `buyerEmail` normalizado; `cardNumber` intacto |
| `parsePartnerPurchase recusa cartão 123, 15, 17 dígitos e com espaços` | Cartão | `ok: false` |
| `parsePartnerPurchase recusa e-mail mal formado, vazio e não-string` | E-mail | `ok: false` |
| `parsePartnerPurchase recusa campo faltando, null, array e número` | Forma | `ok: false` |
| `formatIsoOffset usa o fuso do app` | Datas | `2027-01-15T21:00:00-03:00` para 00:00 UTC do dia 16 |
| `GET events lista só publicados com as cinco chaves` | Listagem | Chaves exatas e ordem; rascunho e cancelado ausentes; esgotado com 0 |
| `GET events: availableSeats igual a capacity - reserved` | R05 | Evento com 1 de 3 ocupadas → 2 |
| `POST purchases 202 com ticketId, code e pending` | Compra | Corpo com três chaves; ingresso `channel = 'api'`, `buyer_user_id` nulo, `reserved + 1` |
| `POST purchases normaliza o e-mail` | E-mail | `buyer_email` em minúsculas |
| `POST purchases 422 para cada corpo inválido` | BR-05 | Texto exato `{"error":"invalid_request"}`; nenhum ingresso |
| `POST purchases 422 tem precedência sobre evento inexistente` | BR-06 | 422 |
| `POST purchases 404 para inexistente, rascunho e cancelado` | R02 | Texto exato `{"error":"event_not_available"}` |
| `POST purchases 404 tem precedência sobre esgotado` | BR-06 | Cancelado e cheio → 404 |
| `POST purchases 409 sem vaga` | R07 | Texto exato `{"error":"sold_out"}` |
| `GET tickets devolve ingresso de qualquer canal` | Consulta | Cinco chaves; `checkedIn` false; ingresso `storefront` também |
| `GET tickets reflete checked_in_at` | `checkedIn` | Com `checked_in_at` preenchido → `true` |
| `GET tickets 404 para inexistente` | Consulta | Texto exato `{"error":"ticket_not_found"}` |
| `rajada de 30 numa lotação 5, rodada 1 e rodada 2` | RNF01 | 5 × 202 e 25 × 409 em cada; `reserved = 5`; 5 ingressos por evento |
| `rajada mista vitrine + API não passa da lotação` | R07 | Total aceito = lotação |
| `e2e: guarda nas três rotas` | Chave | 401 exato sem chave e com chave errada; com a chave da seed, nenhuma rota responde 401 nem `not_found` |
| `e2e: compra pela API não aparece em Meus ingressos` | D04 | Paula sem ingressos |
| `e2e: vitrine e API dividem a lotação` | R07 | 409 na API e "Ingressos esgotados" na vitrine |
| `e2e: 0001 confirmado e 0004 recusado pela consulta` | R08 | Com `GATEWAY_DELAY_SCALE` reduzido |
