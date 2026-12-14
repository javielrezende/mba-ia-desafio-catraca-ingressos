# Spec: Painel do evento

## 1. Technical Overview

**What.** A F07 ocupa a região "Painel" que a F02 reservou na página de gestão do evento
(`/organizador/eventos/[id]`, hoje `<section id="painel" aria-label="Painel" />`). A página, já
restrita ao organizador dono, passa a buscar um resumo agregado dos ingressos do evento e a
renderizar seis números com os rótulos fixados por R12, nesta ordem: **Confirmados**,
**Pendentes**, **Check-ins**, **Vagas disponíveis**, **Receita** e **Estornados**. A contagem não
distingue canal: ingressos da vitrine (`storefront`) e da API de parceiros (`api`) somam igual.

**Why.** O painel é o ponto onde a primeira tentativa errou ("o painel somava estorno como
receita"). Por isso os seis números saem de **uma única instrução SQL** sobre a tabela `tickets`
(agregações `COUNT(*) FILTER` / `SUM(...) FILTER` por status), lida no mesmo instante: os números
são sempre consistentes entre si (Vagas disponíveis = lotação − Confirmados − Pendentes) e cada
definição é um filtro de status explícito, sem nenhum contador paralelo que possa divergir. A
receita soma `tickets.price_cents` — o preço vigente gravado em cada compra pela F03 —, nunca o
preço atual do evento. A página já é `force-dynamic`, então recarregar basta para ver números novos
(D06, RNF09).

**Scope.**

**Included:**
- Serviço de leitura `getEventPanel(organizerId, eventId)` (RF07.1–RF07.7): uma consulta agregada,
  escopada pelo dono, que devolve os seis números do evento.
- Regra de Vagas disponíveis do painel conforme R05 literal: lotação − (pendentes + confirmados),
  zero em evento cancelado, nunca negativa (inclusive em rascunho, que mostra a lotação).
- Componente `EventPanel` na região reservada da página de gestão (RF07.1), com os seis rótulos e
  valores, a Receita formatada em reais ("R$ 350,00").
- Visibilidade só para o organizador dono (RF07.8), herdada da página de gestão (F01/F02) e
  reforçada pelo filtro de dono dentro da consulta.
- Documentação (`AGENTS.md`, `README.md`): onde fica o painel e a definição de cada número.

**Deferred:** nenhum (o PRD não divide a F07 em Core/Full).

**Excluded:**
- Atualização ao vivo (polling, websocket): o PRD fixa atualização por recarga (D06).
- Números do painel na API de parceiros ou em qualquer outra página (o PRD só pede na gestão).
- Contadores de recusados e cancelados: não fazem parte dos seis números de R12 (só não entram
  na Receita).
- Mudança no cálculo de `availableSeats` da vitrine e da API (F03/F04), que continua devolvendo
  zero para tudo que não está publicado.

**Input contracts (Consumes):**
- F02: tabela `events` (`id`, `organizer_id`, `capacity`, `status`); página de gestão em
  `/organizador/eventos/[id]` com `requireOrganizer()` e `getEventForOrganizer()` (404 para outro
  organizador, 403 para participante, redirect para `/entrar?next=…` para visitante) e a região
  `<section id="painel">` reservada.
- F03: tabela `tickets` (`event_id`, `status`, `price_cents` = preço vigente na compra), compra
  pela vitrine e worker do gateway, índice `tickets_event_idx (event_id, status)`.
- F04: ingressos de canal `api` na mesma tabela `tickets` e na mesma lotação.
- F05: `tickets.checked_in_at` (nulo = sem check-in), gravado só por "Entrada liberada".
- F06: `cancelEvent` passa, na mesma transação, `confirmed` → `refunded` e `pending` →
  `cancelled`; resposta tardia do gateway não altera esses status.

**Output contracts (Provides):**
- A página de gestão mostra o painel do evento com os seis números (nenhuma feature a jusante;
  F07 é a última wave).

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | Confirmados = quantidade de ingressos do evento com status `confirmed`, de qualquer canal, com ou sem check-in. | RF07.2 | Evento com 2 confirmados (um com check-in) mostra Confirmados 2 |
| BR-02 | Pendentes = quantidade de ingressos do evento com status `pending`, de qualquer canal. | RF07.3 | Compra com cartão final 0003 antes de 30 s mostra Pendentes 1 |
| BR-03 | Check-ins = quantidade de ingressos `confirmed` com `checked_in_at` preenchido. Ingresso que passou pelo check-in e depois foi estornado deixa de contar. | RF07.4 | Check-in de 1 de 2 confirmados mostra Check-ins 1; após o cancelamento, Check-ins 0 |
| BR-04 | Vagas disponíveis = 0 se o evento está cancelado; senão, `max(0, lotação − Confirmados − Pendentes)`. Rascunho segue a mesma fórmula (mostra a lotação, já que não vende). | RF07.5 (R05) | Lotação 3 com 1 pendente e 1 confirmado mostra 1; evento cancelado mostra 0 |
| BR-05 | Receita = soma de `price_cents` dos ingressos `confirmed`, exibida com `formatBRL` ("R$ 350,00", espaço comum); zero vira "R$ 0,00". Pendentes, recusados, cancelados e estornados não somam. | RF07.6 (R03, R12) | Evento de R$ 20,00 com 1 confirmado, 1 pendente e 1 recusado mostra "R$ 20,00" |
| BR-06 | A receita usa o valor pago em cada compra, não o preço atual do evento. | RF07.6 (R03) | Duas compras a R$ 100,00 e uma a R$ 150,00 somam "R$ 350,00" |
| BR-07 | Estornados = quantidade de ingressos com status `refunded`. | RF07.7 | Cancelar evento com 1 confirmado mostra Estornados 1 |
| BR-08 | Os seis números vêm de uma única leitura do banco, para serem consistentes entre si no mesmo carregamento. | RF07.1 | Em qualquer carregamento, Vagas disponíveis = lotação − Confirmados − Pendentes (fora de cancelado) |
| BR-09 | O painel só é renderizado para o organizador dono; para qualquer outro, a resposta não contém nenhum rótulo nem número do painel. | RF07.8 (R13) | Org B recebe 404 sem "Confirmados"; participante 403; visitante redirect |
| BR-10 | O painel aparece em qualquer status do evento (rascunho, publicado, cancelado). | RF07.1 | Página de gestão de evento cancelado mostra o painel |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Consultar o painel | Organizador abre a página de gestão do próprio evento | Página carrega → seção "Painel" com os seis rótulos e valores | Seis números visíveis, Receita em reais |
| Atualizar números | Organizador recarrega a página | Nova leitura agregada a cada requisição | Números refletem o estado atual dos ingressos |
| Acesso indevido | Org B, participante ou visitante abre o endereço | Fluxo de acesso da gestão (404 / 403 / redirect) | Nenhum número do painel exibido |

## 3. Impacto na Architecture

Componentes afetados:
- `src/server/panel/panel.ts` (novo) — consulta agregada e regra de vagas.
- `src/components/event-panel.tsx` (novo) — apresentação dos seis números.
- `src/app/organizador/eventos/[id]/page.tsx` (modificado) — busca o painel e substitui a região
  reservada.
- `src/app/globals.css` (modificado) — estilo da grade de números, seguindo `.card`/`.summary`.

```mermaid
graph TD
    A[Organizador] --> B["/organizador/eventos/[id] (RSC, force-dynamic)"]
    B --> C["requireOrganizer + getEventForOrganizer"]
    C -->|dono| D["getEventPanel (src/server/panel/panel.ts)"]
    D --> E["events + tickets (uma instrução SQL)"]
    D --> F["EventPanel (src/components/event-panel.tsx)"]
    C -->|outro organizador| G["notFound (404)"]
    C -->|participante| H["forbidden (403)"]
    C -->|visitante| I["redirect /entrar?next=…"]
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Fonte dos números | Uma instrução SQL: `events LEFT JOIN tickets`, `COUNT(*) FILTER (WHERE status = …)` e `SUM(price_cents) FILTER (WHERE status = 'confirmed')`, agrupada pelo evento | Seis consultas separadas, ou Vagas a partir de `events.reserved` | Os seis números saem do mesmo snapshot e as vagas derivam das mesmas contagens; se um dia `reserved` divergir dos ingressos, o painel mostra o estado dos ingressos (que é a definição de R05) |
| Vagas em rascunho | R05 literal: lotação − ocupadas (rascunho mostra a lotação); zero só em cancelado | Reusar `availableSeats()` da vitrine (zero fora de publicado) | Decisão do usuário na entrevista. O helper da vitrine/API não muda; o painel usa uma regra própria, documentada aqui |
| Escopo do dono | Filtro `organizer_id` também dentro da consulta do painel (devolve `null` fora do dono) | Confiar só em `getEventForOrganizer` | Defesa em profundidade com custo zero; o painel nunca é lido por id sozinho |
| Atualização | Server Component renderizado a cada requisição (`force-dynamic` já existente) | Polling no cliente | Fiel a D06 (recarregar basta); nada de JS novo no cliente |
| Valor monetário | Soma em centavos (`bigint` no SQL, convertido para `number`) e `formatBRL` existente | Somar em reais no JS | Sem erro de ponto flutuante; mesmo formato das outras telas |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | O painel aparece em qualquer status do evento, inclusive rascunho e cancelado. | O PRD diz que a página de gestão mostra o painel, sem restrição; UC08 exige o painel no evento cancelado. | PRD RF07.1 + UC08 |
| A-02 | Os seis números aparecem na ordem do PRD: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita, Estornados. | O PRD lista os rótulos, sem fixar layout. | PRD Experience |
| A-03 | Os números inteiros aparecem sem separador de milhar nem texto extra (ex.: "3"); a Receita usa `formatBRL` ("R$ 350,00", espaço comum U+0020). | Os critérios comparam valores exatos; eventos são pequenos. | PRD RF07.6 + `src/lib/money.ts` |
| A-04 | Recusados e cancelados não têm número próprio no painel. | R12 define só os seis números. | Brief R12 |
| A-05 | Vagas disponíveis nunca é negativa (`max(0, …)`). | A constraint `events_reserved_check` já impede ocupação acima da lotação; o `max` só protege a exibição. | Codebase (schema) |
| A-06 | Nenhuma mudança na seed: os itens do contrato criam eventos novos e compram pela vitrine e pela API com os cartões de teste; a seed atual (`evt-a-ocupado`, `evt-a-cancelado`) serve aos itens de leitura e de acesso. | Pendente exige compra real (o worker resolveria um pendente semeado); eventos novos isolam os itens. | Decisão do usuário na entrevista |
| A-07 | O quality gate do contrato é só `npm run gates`. | Mesmo wrapper das F01–F06 (lint, typecheck, Vitest, build). | Decisão do usuário na entrevista |
| A-08 | Nenhuma migration: o índice `tickets_event_idx (event_id, status)` atende a agregação por evento. | Eventos pequenos; a consulta lê só as linhas de um evento. | Codebase (schema) |
| A-09 | A região do painel é uma `<section>` com título visível "Painel" (`h2`) e uma lista de definição (`dl`) com um par rótulo (`dt`) → valor (`dd`) por número; cada `dd` tem um `data-testid` estável (`panel-confirmed`, `panel-pending`, `panel-checkins`, `panel-available`, `panel-revenue`, `panel-refunded`). | Os itens precisam ler cada número associado ao seu rótulo; segue o padrão `dl.summary` e `data-testid="event-capacity"` da página. | Codebase (página de gestão) |

## 5. Component Overview

**Backend:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/server/panel/panel.ts` | Novo | Leitura do painel | Tipo `EventPanel` (`confirmed`, `pending`, `checkIns`, `availableSeats`, `revenueCents`, `refunded`); `getEventPanel(organizerId, eventId, db?)` com a instrução agregada escopada pelo dono (devolve `null` fora do dono ou id inexistente); função pura `panelAvailableSeats({ status, capacity, confirmed, pending })` com BR-04 |

**Frontend:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/components/event-panel.tsx` | Novo | Apresentação do painel | Server Component; `section#painel` com `h2` "Painel" e `dl` com os seis pares rótulo → valor na ordem de A-02; Receita via `formatBRL`; `data-testid` de A-09 |
| `src/app/organizador/eventos/[id]/page.tsx` | Modificado | Página de gestão | Depois do `getEventForOrganizer`, chamar `getEventPanel` e trocar a região reservada por `<EventPanel>`; o painel é renderizado em qualquer status |
| `src/app/globals.css` | Modificado | Estilo | Grade responsiva dos seis números, reaproveitando os tokens de `.card` e `.summary` |

**Testes e documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/unit/panel-seats.test.ts` | Novo | Unidade | Regra de vagas do painel (BR-04) |
| `tests/integration/panel.test.ts` | Novo | Integração | `getEventPanel` contra o Postgres efêmero, com ingressos em todos os status e dos dois canais |
| `tests/e2e/panel.spec.ts` | Novo | E2E | Painel na página de gestão: números, recarga, cancelamento, acesso |
| `AGENTS.md`, `README.md` | Modificado | Documentação | Onde fica o painel e a definição de cada número |

**Database:** nenhuma migration (A-08).

## 6. API Contracts

A F07 não cria rota HTTP nem server action: o painel é renderizado no HTML da página de gestão
existente. O contrato de entrada é a própria página.

**Página: Gestão do evento (painel)**
- **Method:** GET
- **Path:** `/organizador/eventos/{eventId}`
- **Authentication:** cookie `catraca_session` de organizador dono do evento

**Respostas:**

| Situação | Status | Conteúdo relevante |
|----------|--------|--------------------|
| Organizador dono | 200 | Seção "Painel" com os seis rótulos e valores |
| Outro organizador ou id inexistente | 404 | "Evento não encontrado.", sem nenhum rótulo do painel |
| Participante | 403 | Página de acesso negado, sem nenhum rótulo do painel |
| Sem sessão | 307 | `Location: /entrar?next=%2Forganizador%2Feventos%2F{eventId}` |

**Interface interna `getEventPanel` (retorno de exemplo, evento de lotação 3 com 2 confirmados de
R$ 20,00, sem check-in):**

```json
{
  "confirmed": 2,
  "pending": 0,
  "checkIns": 0,
  "availableSeats": 1,
  "revenueCents": 4000,
  "refunded": 0
}
```

**Renderização (A-09):**

| Rótulo (`dt`) | `data-testid` do valor | Exemplo |
|---------------|------------------------|---------|
| Confirmados | `panel-confirmed` | `3` |
| Pendentes | `panel-pending` | `0` |
| Check-ins | `panel-checkins` | `0` |
| Vagas disponíveis | `panel-available` | `0` |
| Receita | `panel-revenue` | `R$ 350,00` |
| Estornados | `panel-refunded` | `0` |

## 7. Data Model

Sem alteração de schema. A consulta lê:

| Tabela | Colunas lidas | Uso |
|--------|---------------|-----|
| `events` | `id`, `organizer_id`, `capacity`, `status` | Escopo do dono e regra de vagas |
| `tickets` | `event_id`, `status`, `price_cents`, `checked_in_at` | Contagens e receita |

Forma da instrução (descritiva, não código final): `SELECT` sobre `events e LEFT JOIN tickets t
ON t.event_id = e.id` com `WHERE e.id = $eventId AND e.organizer_id = $organizerId`, `GROUP BY
e.id, e.capacity, e.status`, e as colunas agregadas:
- `confirmed` = `COUNT(t.id) FILTER (WHERE t.status = 'confirmed')`
- `pending` = `COUNT(t.id) FILTER (WHERE t.status = 'pending')`
- `check_ins` = `COUNT(t.id) FILTER (WHERE t.status = 'confirmed' AND t.checked_in_at IS NOT NULL)`
- `refunded` = `COUNT(t.id) FILTER (WHERE t.status = 'refunded')`
- `revenue_cents` = `COALESCE(SUM(t.price_cents) FILTER (WHERE t.status = 'confirmed'), 0)`

Os contadores e a soma chegam como `bigint`/`numeric` do driver e são convertidos para `number`.
Índice usado: `tickets_event_idx (event_id, status)`.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Outro organizador abre o endereço | `getEventForOrganizer` devolve `null` | `notFound()` antes de qualquer leitura do painel | 404 "Evento não encontrado.", sem painel | - |
| Participante abre o endereço | `requireOrganizer` | `forbidden()` | 403, sem painel | - |
| Visitante abre o endereço | `requireOrganizer` sem sessão | Redirect para `/entrar?next=…` | Tela de login, sem painel | - |
| Evento sem nenhum ingresso | `LEFT JOIN` sem linhas de `tickets` | Contagens 0, receita 0 | Zeros e "R$ 0,00"; vagas = lotação (ou 0 se cancelado) | - |
| Evento cancelado | `status = 'cancelled'` | Vagas 0; F06 já passou os ingressos a estornado/cancelado | Confirmados 0, Pendentes 0, Receita "R$ 0,00", Estornados = ex-confirmados | - |
| Resposta tardia do gateway após o cancelamento | F06 (`UPDATE … WHERE status = 'pending'` não casa) | Nenhum número muda | Painel estável | - |
| `getEventPanel` devolve `null` depois de a página encontrar o evento (corrida impossível na prática: evento não é excluído) | Retorno `null` | `notFound()` | 404 | - |
| Falha do banco na leitura | Exceção do driver | Propaga para o boundary de erro do Next.js (500) | Página de erro padrão | - |

## 9. Estratégia de Testing

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/unit/panel-seats.test.ts` | Unit | `panelAvailableSeats` | 100% |
| `tests/integration/panel.test.ts` | Integration | `getEventPanel` contra Postgres (Testcontainers) | 90% |
| `tests/e2e/panel.spec.ts` | E2E | Página de gestão no navegador | Fluxos do painel |

**`tests/unit/panel-seats.test.ts`:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `publicado desconta pendentes e confirmados` | lotação 3, 1 + 1 | 1 |
| `cancelado é sempre zero` | lotação 5, nenhum ingresso | 0 |
| `rascunho mostra a lotação` | lotação 4, nenhum ingresso | 4 |
| `nunca negativo` | ocupadas acima da lotação | 0 |

**`tests/integration/panel.test.ts`:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `evento sem ingressos` | evento publicado novo | tudo 0, vagas = lotação, receita 0 |
| `conta os dois canais` | 1 confirmado `storefront` + 1 confirmado `api` | confirmed 2, revenueCents = soma |
| `check-in conta só confirmados` | 2 confirmados, 1 com `checked_in_at` | confirmed 2, checkIns 1 |
| `pendente ocupa vaga e não soma receita` | lotação 3, 1 pendente + 1 confirmado | pending 1, availableSeats 1, revenue = 1 preço |
| `recusado e cancelado fora da receita` | 1 confirmado, 1 pendente, 1 recusado | revenue = só o confirmado |
| `preço vigente por compra` | compras a 10000, 10000 e 15000 | revenueCents 35000 |
| `cancelamento estorna e zera` | `cancelEvent` com 1 confirmado (com check-in) e 1 pendente | confirmed 0, pending 0, checkIns 0, refunded 1, availableSeats 0, revenue 0 |
| `outro organizador recebe null` | id de evento de A, organizador B | `null` |
| `id inexistente recebe null` | id aleatório | `null` |

**`tests/e2e/panel.spec.ts`** (Playwright, contra o produto no ar; reaproveita
`tests/e2e/helpers.ts`):

| Cenário | Descrição |
|---------|-----------|
| leitura da seed | `evt-a-ocupado` mostra Confirmados 2, Pendentes 0, Check-ins 0, Vagas 1, Receita "R$ 40,00", Estornados 0 |
| rótulos | os seis rótulos, na ordem, dentro da região "Painel" |
| recarga | pendente → confirmado após recarregar (cartão final 0001) |
| check-in | Check-ins passa de 0 a 1 depois de "Entrada liberada" |
| cancelamento | Estornados 1, Receita "R$ 0,00", Vagas 0 |
| acesso | org B 404, participante 403, visitante redirect, sem rótulos do painel |

Critérios de saída (PRD §12): `npm run gates` verde; os cenários E2E rodam no modo padrão do gateway
(o contrato cobra os tempos reais do brief); os testes automatizados podem reduzir
`GATEWAY_DELAY_SCALE`.
