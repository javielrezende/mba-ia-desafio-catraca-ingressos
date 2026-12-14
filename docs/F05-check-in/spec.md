# Spec: Check-in

## 1. Technical Overview

**What.** A F05 ocupa a região "Check-in" que a F02 reservou na página de gestão do evento
(`/organizador/eventos/[id]`). O organizador dono digita o código de um ingresso e clica em
"Fazer check-in"; uma server action chama o serviço de check-in, que decide a mensagem pela
primeira situação verdadeira da lista de R10 e, só quando a resposta é "Entrada liberada", grava o
momento do check-in no próprio ingresso (`tickets.checked_in_at`). O status do ingresso nunca muda:
o check-in é uma informação à parte, que a API de parceiros (F04, como `checkedIn`) e o painel
(F07, como "Check-ins") vão ler da mesma coluna.

**Why.** A portaria é onde a primeira tentativa falhou ("evento cancelado continuava deixando gente
entrar"). Por isso o registro do check-in é um único `UPDATE` condicional que só acontece quando
todas as condições de "Entrada liberada" valem ao mesmo tempo (dono, evento publicado, ingresso
daquele evento, confirmado e ainda sem check-in). Duas leituras do mesmo código ao mesmo tempo
nunca liberam duas entradas, e um cancelamento concorrente nunca deixa passar um ingresso. Quando o
`UPDATE` não afeta linha, uma leitura posterior, sem escrita, classifica a recusa seguindo
exatamente a ordem de R10, de modo que as mensagens (fixadas byte a byte pelo brief) sejam sempre
as da primeira situação verdadeira.

**Scope.**

**Included:**
- Coluna `tickets.checked_in_at` (momento do check-in; nulo = sem check-in) e migration versionada.
- Seed: os ingressos de exemplo voltam sem check-in a cada execução da seed.
- Serviço `checkInTicket` (RF05.2, RF05.3, RF05.5): registro atômico de "Entrada liberada" e
  classificação das recusas na ordem de R10, sempre escopado pelo organizador dono.
- Server action `checkInAction` e o formulário de check-in na página de gestão (RF05.1): campo
  "Código do ingresso", botão "Fazer check-in", resultado em destaque e campo pronto para o próximo
  código (Experience do PRD).
- Evento cancelado (RF05.4): o campo continua disponível e vale a lista de R10, com "Evento
  cancelado" para os ingressos do próprio evento.
- Validação de código vazio (Error Handling do PRD): pede o código sem exibir mensagem de R10.
- Documentação (`AGENTS.md`, `README.md`): onde fica o check-in e como o registro é guardado.

**Deferred:** nenhum (o PRD não divide a F05 em Core/Full).

**Excluded:**
- Campo `checkedIn` na consulta de ingresso da API de parceiros (F04, irmã na wave 4). A F05 só
  grava `checked_in_at`; a F04 expõe `checkedIn = checked_in_at IS NOT NULL`.
- Número "Check-ins" do painel (F07).
- Passagem dos ingressos a `refunded`/`cancelled` no cancelamento (F06, irmã na wave 4). O
  resultado do check-in em evento cancelado não depende dela: "Evento cancelado" vem antes de
  qualquer checagem de status.
- Desfazer check-in, check-in em lote, leitura por QR code e check-in por participante ou parceiro
  (nada disso está no PRD).

**Input contracts (Consumes):**
- F02: tabela `events` (`id`, `organizer_id`, `status`); `getEventForOrganizer(organizerId,
  eventId)` (escopo do dono; `null` para não-dono e id inexistente); página de gestão em
  `/organizador/eventos/[id]` com a região `<section id="check-in">` reservada; `requireOrganizer()`
  e a guarda de `/organizador/*` do `src/proxy.ts` (F01).
- F03: tabela `tickets` (`code` único, `event_id`, `status`), com ingressos de qualquer canal
  (`storefront` e `api`); ingressos da seed `SEED_TICKETS`; compra pela vitrine e worker do gateway,
  usados para produzir ingressos pendentes, confirmados e recusados.

**Output contracts (Provides):**
- `tickets.checked_in_at` (`timestamptz`, nulo = sem check-in), gravado só por "Entrada liberada" e
  nunca apagado pela F05. Leitura de "passou pelo check-in" = `checked_in_at IS NOT NULL` (F07; e a
  F04, que é irmã e fica fora do fecho, pela mesma regra).

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | A página de gestão de qualquer evento do organizador dono tem a seção "Check-in" com o campo "Código do ingresso" e o botão "Fazer check-in", em rascunho, publicado ou cancelado. Não-dono recebe o 404 da F02 ("Evento não encontrado."), sem o formulário | RF05.1, RF05.4, RF05.5 (R04, R13) | Dono vê o formulário; B, participante e visitante não |
| BR-02 | O código digitado é normalizado antes de qualquer leitura: espaços nas pontas removidos e letras em maiúsculas. Vazio depois disso → "Informe o código do ingresso." no campo, sem mensagem de R10 e sem leitura do ingresso | Error Handling do PRD | Envio vazio ou só com espaços pede o código |
| BR-03 | A mensagem exibida é a da primeira situação verdadeira, nesta ordem, byte a byte: (1) não há ingresso com esse código **neste** evento → "Ingresso inválido para este evento"; (2) o evento está `cancelled` → "Evento cancelado"; (3) o ingresso não está `confirmed` → "Ingresso não confirmado"; (4) `checked_in_at` não é nulo → "Ingresso já utilizado"; (5) senão → "Entrada liberada" | RF05.2 (R10) | Uma verificação por fronteira de precedência |
| BR-04 | "Entrada liberada" é decidida e registrada numa instrução só: `UPDATE tickets SET checked_in_at = now() FROM events WHERE tickets.event_id = events.id AND events.id = $eventId AND events.organizer_id = $organizerId AND events.status = 'published' AND tickets.code = $code AND tickets.status = 'confirmed' AND tickets.checked_in_at IS NULL RETURNING tickets.id`. Uma linha = "Entrada liberada" | RF05.3 (R10) + regra de atomicidade do `CLAUDE.md` | Dois envios simultâneos do mesmo código: um "Entrada liberada", outro "Ingresso já utilizado" |
| BR-05 | Sem linha no `UPDATE`, uma leitura posterior, sem escrita, classifica a recusa: evento do dono inexistente → `event_not_found`; depois BR-03 (1)–(4). Se a leitura não encontrar nenhum motivo (o worker confirmou o ingresso entre o `UPDATE` e a leitura), o `UPDATE` é tentado uma única vez mais e o resultado é reclassificado | RF05.2 (R10) | Recusas nunca gravam `checked_in_at` |
| BR-06 | Nenhuma recusa altera o ingresso. "Entrada liberada" altera só `checked_in_at`: o `status` continua `confirmed` e "Meus ingressos" continua mostrando "confirmado" | RF05.3 (R10) | Status do ingresso igual antes e depois |
| BR-07 | O check-in vale para ingressos de qualquer canal (`storefront` e `api`): o filtro é só por código e evento | RF05.5 (R13) | Ingresso de parceiros da seed resulta em "Entrada liberada" |
| BR-08 | A server action repete a checagem de dono: `requireOrganizer()` e o serviço escopado por `organizer_id`. Um envio forçado por outro organizador recebe "Evento não encontrado." (mensagem da F02), sem mensagem de R10 e sem registro. Participante e visitante são barrados antes pela guarda de `/organizador/*` (403 e redirect para `/entrar`) | RF05.5 (R13) | Envio forçado de B não registra check-in |
| BR-09 | Em evento cancelado, o campo continua disponível (RF05.4 permite as duas formas; esta spec fixa a do campo disponível) e vale BR-03: ingresso do próprio evento → "Evento cancelado"; código de outro evento ou inexistente → "Ingresso inválido para este evento" | RF05.4 (R10) | UC06: depois do cancelamento, ingresso de outro evento continua inválido |
| BR-10 | Depois de qualquer resultado (inclusive o pedido de código), o campo fica vazio e com o foco, pronto para o próximo código; o resultado fica visível até o próximo envio | Experience do PRD | Campo vazio e focado após o envio |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Validar um ingresso | Pessoa chega à porta com um código | Organizador digita o código em "Código do ingresso" → "Fazer check-in" | Mensagem de R10 em destaque ("Entrada liberada" em estilo de sucesso; as demais em estilo de alerta); campo vazio e focado |
| Código vazio | Organizador clica "Fazer check-in" sem código | — | "Informe o código do ingresso." no campo; nenhuma mensagem de R10 |
| Portaria de evento cancelado | Organizador abre a gestão de um evento cancelado | Aviso "Este evento foi cancelado." (F02) e o formulário de check-in disponível | Ingressos do evento resultam em "Evento cancelado" |

**NFRs aplicáveis:**
- RNF09 (status por recarga): a página de gestão já é `dynamic = "force-dynamic"` (F02); a action
  chama `revalidatePath` da gestão para que o painel da F07 reflita o check-in na recarga.
- Mensagens idênticas ao texto fixado (métrica da Seção 4 e RK08): as cinco mensagens vivem numa
  constante única copiada do brief e são cobradas por igualdade exata nos testes.

## 3. Architecture Impact

Componentes afetados:

- `src/db/schema.ts`, `src/db/migrations/0003_*.sql`: coluna `checked_in_at` em `tickets`.
- `src/db/seed.ts`: upsert dos ingressos de exemplo zera `checked_in_at`.
- `src/lib/validation.ts`: `CHECKIN_MESSAGES` e `normalizeTicketCode`.
- `src/server/checkin/checkin.ts`: serviço `checkInTicket`.
- `src/server/checkin/actions.ts`: server action `checkInAction`.
- `src/app/organizador/eventos/[id]/check-in-form.tsx` e `page.tsx`: formulário na região reservada.

```mermaid
graph TD
    ORG[Organizador dono] --> PAGE["src/app/organizador/eventos/[id]/page.tsx"]
    PAGE --> FORM["check-in-form.tsx (client)"]
    FORM --> ACT["src/server/checkin/actions.ts: checkInAction"]
    ACT --> GUARD["requireOrganizer (F01)"]
    ACT --> SVC["src/server/checkin/checkin.ts: checkInTicket"]
    SVC --> UPD["UPDATE tickets ... checked_in_at (condicional único)"]
    SVC --> CLS["leitura de classificação (ordem de R10)"]
    UPD --> DB[("Postgres: events, tickets")]
    CLS --> DB
    PROXY["src/proxy.ts (/organizador/*)"] -.->|"barra participante e visitante"| ACT
    F07["F07: painel"] -.->|"lê checked_in_at"| DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Onde guardar o check-in | Coluna `tickets.checked_in_at` (nulo = sem check-in) | Tabela `check_ins` separada | Um ingresso tem no máximo um check-in; a coluna dispensa join para F04/F07 e permite o `UPDATE` condicional único. Perde-se histórico de tentativas recusadas (não pedido pelo PRD) |
| Registro concorrente | `UPDATE … FROM events … WHERE` com todas as condições de "Entrada liberada" | Ler o ingresso, conferir e gravar | Uma instrução atômica, sem lock explícito, coerente com a regra de R07 do projeto; a classificação da recusa fica numa leitura separada |
| Classificação da recusa | Leitura posterior sem escrita, na ordem de R10, com uma nova tentativa do `UPDATE` quando a leitura não acha motivo | Classificar antes e gravar depois | A mensagem é sempre a da primeira situação verdadeira no momento da leitura; a corrida "pendente → confirmado" não produz recusa errada |
| Campo em evento cancelado | Campo disponível e lista de R10 aplicada | Trocar o campo pela mensagem "Evento cancelado" | Permite verificar a precedência 1 > 2 (UC06: ingresso de outro evento continua inválido depois do cancelamento) |
| Normalização do código | `trim` + maiúsculas; sem outra validação de formato | Rejeitar códigos fora do formato de 8 caracteres | Qualquer código que não exista no evento cai na situação (1) de R10, como o brief pede; digitação em minúsculas não barra quem tem ingresso |
| Recusa a não-dono | "Evento não encontrado." (mesma resposta da F02 para não-dono e id inexistente) | Exibir "Ingresso inválido para este evento" | Não revela a existência do evento de outro organizador (R13) e não usa uma mensagem de R10 fora da portaria do dono |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Gate único `npm run gates` (lint + typecheck + Vitest + build) | Wrapper já usado pelos contratos da F01–F03 | Auto-Accept: quality gates detectados (regra do wrapper) |
| A-02 | Rótulos: seção "Check-in"; campo "Código do ingresso"; botão "Fazer check-in"; código vazio → "Informe o código do ingresso."; não-dono por envio forçado → "Evento não encontrado." (reuso de `EVENT_MESSAGES.notFound`); linha secundária "Código: <código normalizado>" abaixo da mensagem | O PRD fixa só as cinco mensagens de R10 | Auto-Accept: partial PRD spec |
| A-03 | O resultado do check-in fica numa região própria da seção (`role="status"`, `aria-live="polite"`), cujo texto é só a mensagem de R10; "Entrada liberada" em estilo de sucesso e as demais em estilo de alerta | Experience do PRD ("mensagem em destaque") sem forma definida | Auto-Accept: decisões técnicas com recomendação clara |
| A-04 | Em evento cancelado o campo continua disponível (BR-09) | RF05.4 permite as duas formas | Auto-Accept: decisões técnicas com recomendação clara |
| A-05 | O código é normalizado com `trim` e maiúsculas; código com mais de 64 caracteres é tratado como inexistente sem consulta ao banco | O PRD não define formato de entrada do código | Auto-Accept: partial PRD spec |
| A-06 | O formulário usa `noValidate` (o código vazio chega ao servidor e recebe a mensagem de BR-02) | Comportamento determinístico do pedido de código | Auto-Accept: decisões técnicas com recomendação clara |
| A-07 | Superfícies do contrato: HTTP API (acesso e envios forçados), UI e E2E; sem `## Service`, porque o único consumidor a jusante (F07) lê a coluna, não chama o serviço | Sinais no PRD: página de gestão (UI), R13 por endereço direto (HTTP), UC06 (E2E) | Auto-Accept: conjunto de superfícies ambíguo |
| A-08 | Migration `0003_<nome>` gerada por `npm run db:generate`. F04 e F06 rodam em paralelo na wave 4: se outra feature já tiver ocupado o índice `0003` quando esta for integrada, a migration é regenerada com o próximo índice na resolução do conflito | Paralelismo da wave 4 | Auto-Accept: decisões técnicas com recomendação clara |
| A-09 | A seed devolve os ingressos de exemplo (`SEEDMTA2`, `SEEDMTB3`, `SEEDESG4`) sem check-in a cada execução (`checked_in_at = NULL` no upsert); nenhum ingresso novo entra na seed | Estado de partida dos itens do contrato que usam ingressos da seed | Auto-Accept: decisões técnicas com recomendação clara |
| A-10 | A precedência (3) > (4) de R10 não é alcançável só com F02, F03 e F05: um ingresso com check-in só deixa de estar `confirmed` quando o evento é cancelado (F06), e aí vale (2). O serviço implementa a ordem completa mesmo assim | Fronteira sem cenário reproduzível no fecho | Análise do spec-writer |
| A-11 | Convenções de teste reaproveitadas dos contratos anteriores: seed pelo `src/db/seed.ts`, fixtures em `tests/fixtures/` (nenhuma necessária), sem mocks (gateway simulado no modo padrão) | Contratos F01–F03 | Auto-Accept: múltiplos patterns (o existente) |

**Restrições de produto (PRD Seções 8 e 10):** D02 → evento cancelado nunca libera entrada (BR-03
(2) antes de qualquer checagem de status, e o `UPDATE` exige `published`); D06 → nenhuma
atualização em tempo real, o organizador recarrega a página; RK02 → o check-in em evento cancelado
é coberto por itens que cancelam pela página de gestão real; RK08 → as cinco mensagens são
copiadas byte a byte do brief.

## 5. Component Overview

**Banco e seed:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/db/schema.ts` | Modificado | Schema Drizzle | `checkedInAt: timestamp("checked_in_at", { withTimezone: true })` em `tickets`, nulo por padrão |
| `src/db/migrations/0003_<nome>.sql` | Novo | Migration | `ALTER TABLE tickets ADD COLUMN checked_in_at timestamptz` (gerada pelo drizzle-kit) |
| `src/db/seed.ts` | Modificado | Seed idempotente | O upsert de `SEED_TICKETS` grava `checked_in_at = NULL` (A-09) |

**Domínio:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/lib/validation.ts` | Modificado | Mensagens e normalização | `CHECKIN_MESSAGES` (as cinco de R10 + `codeRequired`); `normalizeTicketCode(raw)` → `{ ok: true, code } \| { ok: false, error }` |
| `src/server/checkin/checkin.ts` | Novo | Serviço de check-in | `checkInTicket({ organizerId, eventId, code }, db?)` → `{ ok: true, outcome } \| { ok: false, reason: "event_not_found" }`, com `outcome` ∈ `invalid_ticket`, `event_cancelled`, `not_confirmed`, `already_used`, `admitted` (BR-03–BR-07); `CHECKIN_OUTCOME_MESSAGE` mapeando cada `outcome` para a mensagem de R10 |
| `src/server/checkin/actions.ts` | Novo | Server action | `checkInAction(prev, formData)`: `requireOrganizer(managePath)`, `normalizeTicketCode`, `checkInTicket`, tradução do resultado, `revalidatePath` da gestão (BR-08) |

**Frontend (App Router):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/app/organizador/eventos/[id]/check-in-form.tsx` | Novo | Formulário (client) | `useActionState(checkInAction)`; campo oculto `eventId`; campo `code` "Código do ingresso" (`autoComplete="off"`, `autoCapitalize="characters"`, `spellCheck={false}`, `maxLength={64}`); `noValidate`; região de resultado (A-03); limpa e foca o campo a cada `submittedAt` (BR-10) |
| `src/app/organizador/eventos/[id]/page.tsx` | Modificado | Página de gestão | Troca a `<section id="check-in">` vazia pela seção com título "Check-in" e o formulário, em qualquer status do evento (BR-01, BR-09); a região do painel (F07) continua reservada |
| `src/app/globals.css` | Modificado | Estilos | Destaque do resultado (sucesso × alerta), coerente com os tokens existentes |

**Testes e documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/unit/checkin-code.test.ts` | Novo | Normalização | `normalizeTicketCode` |
| `tests/integration/checkin.test.ts` | Novo | Serviço | Ordem de R10, atomicidade, escopo do dono, seed |
| `tests/e2e/check-in.spec.ts` | Novo | Playwright | Portaria pela página de gestão |
| `tests/e2e/helpers.ts` | Modificado | Helpers E2E | `checkIn(page, code)` e leitura do resultado |
| `AGENTS.md`, `README.md` | Modificado | Documentação | Check-in na página de gestão, coluna `checked_in_at`, mensagens e reset do check-in pela seed |

## 6. API Contracts

A F05 não expõe rotas JSON. O entry-point é uma server action da página de gestão (POST para
`/organizador/eventos/{id}`, protegido pela guarda de `/organizador/*`).

**Server action `checkInAction`:**

| Field | Type | Required | Validation | Description |
|-------|------|----------|------------|-------------|
| `eventId` | `string` | Sim | até 100 caracteres | Evento da página de gestão |
| `code` | `string` | Sim | não vazio após `trim`; até 64 caracteres (acima disso, tratado como inexistente) | Código digitado na portaria |

**Estado devolvido (exemplos):**

```json
{ "result": { "outcome": "admitted", "message": "Entrada liberada", "code": "K7Q2M9XA" }, "submittedAt": 1797300000000 }
```

```json
{ "fieldError": "Informe o código do ingresso.", "submittedAt": 1797300000500 }
```

```json
{ "formError": "Evento não encontrado.", "submittedAt": 1797300001000 }
```

**Resultados:**

| Code (`outcome` / `reason`) | Resposta na página | Description |
|------|-------------|-------------|
| `invalid_ticket` | "Ingresso inválido para este evento" | Código inexistente ou de outro evento (R10 1) |
| `event_cancelled` | "Evento cancelado" | Evento cancelado (R10 2) |
| `not_confirmed` | "Ingresso não confirmado" | Ingresso `pending`, `declined`, `cancelled` ou `refunded` (R10 3) |
| `already_used` | "Ingresso já utilizado" | `checked_in_at` preenchido (R10 4) |
| `admitted` | "Entrada liberada" | Check-in registrado (R10 5) |
| `code_required` | "Informe o código do ingresso." no campo | Código vazio |
| `event_not_found` | "Evento não encontrado." | Evento inexistente ou de outro organizador |
| (guarda) | 403 / redirect 303 para `/entrar?next=…` | Participante / visitante (F01) |

## 7. Data Model

**Table: `tickets`** (alteração)

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `checked_in_at` | `timestamptz` | Sim | `NULL` | Momento do check-in; nulo = sem check-in |

Nenhum índice novo: a busca do check-in usa `tickets_code_key` (único) e as contagens da F07 usam
`tickets_event_idx`. Nenhum `CHECK` amarrando `checked_in_at` ao status: um ingresso com check-in
passa a `refunded` quando o evento é cancelado (F06), e o registro precisa sobreviver.

**Exemplo de Migration:**
```sql
ALTER TABLE tickets ADD COLUMN checked_in_at timestamptz;
```

**Escritas de referência (forma, não código):**
- Registrar: o `UPDATE … FROM events` de BR-04.
- Classificar (sem escrita): evento por `id` + `organizer_id`; ingresso por `code` + `event_id`.
- Seed: upsert de cada ingresso de exemplo com `checked_in_at = NULL`.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Código vazio ou só espaços | `normalizeTicketCode` | Nenhuma leitura de ingresso | "Informe o código do ingresso." no campo | `code_required` |
| Código inexistente ou de outro evento | Classificação: nenhum ingresso com o código no evento | Nada gravado | "Ingresso inválido para este evento" | `invalid_ticket` |
| Evento cancelado | Classificação: `events.status = 'cancelled'` | Nada gravado | "Evento cancelado" | `event_cancelled` |
| Ingresso não confirmado | Classificação: `status <> 'confirmed'` | Nada gravado | "Ingresso não confirmado" | `not_confirmed` |
| Segundo check-in | Classificação: `checked_in_at` preenchido | O primeiro registro é mantido | "Ingresso já utilizado" | `already_used` |
| Dois envios simultâneos do mesmo código | `UPDATE` condicional afeta uma linha só | Um registro | Um "Entrada liberada", o outro "Ingresso já utilizado" | `admitted` / `already_used` |
| Ingresso confirmado pelo worker entre o `UPDATE` e a leitura | Classificação não acha motivo | Nova tentativa única do `UPDATE` | Mensagem do estado atual | - |
| Cancelamento concorrente com o check-in | `UPDATE` exige `events.status = 'published'` | Ou registra antes do cancelamento, ou recusa com "Evento cancelado" | Mensagem de R10 | - |
| Outro organizador (envio forçado) | Evento não pertence ao organizador | Nada gravado | "Evento não encontrado." | `event_not_found` |
| Participante ou visitante (envio forçado) | Guarda de `/organizador/*` | Nada executado | 403 "Acesso restrito a organizadores." / redirect para `/entrar` | - |
| Falha inesperada do banco | Exceção na action | Nada gravado (instrução única) | Erro genérico do Next | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o contrato aprovado por avaliação
independente, com o gateway no modo padrão. Os testes automatizados podem produzir ingressos
`confirmed`/`declined` direto pelo serviço de compra + `resolveDuePayments(now)` adiantado, ou com
`GATEWAY_DELAY_SCALE` reduzido nos E2E.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/unit/checkin-code.test.ts` | Unit | `normalizeTicketCode` | 100% |
| `tests/integration/checkin.test.ts` | Integration | `checkInTicket` contra o Postgres do Testcontainers | 95% |
| `tests/integration/seed.test.ts` | Integration | Seed zera `checked_in_at` | — |
| `tests/e2e/check-in.spec.ts` | E2E (Playwright) | Formulário na página de gestão | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `normalizeTicketCode remove espaços e põe em maiúsculas` | Normalização | `" k7q2m9xa "` → `"K7Q2M9XA"` |
| `normalizeTicketCode recusa vazio e só espaços` | Código vazio | `error = "Informe o código do ingresso."` |
| `CHECKIN_MESSAGES são idênticas ao brief` | Texto fixado | Igualdade exata das cinco strings |
| `confirmado sem check-in → admitted e grava checked_in_at` | R10 (5) | `outcome = admitted`; `checked_in_at` não nulo; `status = confirmed` |
| `segundo check-in → already_used e mantém o primeiro momento` | R10 (4) | `checked_in_at` inalterado |
| `pending e declined → not_confirmed sem gravar` | R10 (3) | `checked_in_at` nulo |
| `código inexistente → invalid_ticket` | R10 (1) | — |
| `ingresso de outro evento (mesmo e outro organizador) → invalid_ticket` | R10 (1) | Sem gravar no outro evento |
| `evento cancelado: ingresso do evento → event_cancelled` | R10 (2) | Inclusive ingresso com check-in e ingresso pendente |
| `evento cancelado: código de outro evento → invalid_ticket` | Precedência 1 > 2 | — |
| `evento de outro organizador → event_not_found sem gravar` | R13 | `checked_in_at` nulo |
| `ingresso de canal api → admitted` | RF05.5 | — |
| `dez check-ins simultâneos do mesmo código → um admitted` | Atomicidade | 1 `admitted`, 9 `already_used` |
| `seed devolve ingressos de exemplo sem check-in` | Seed | Após check-in e re-seed, `checked_in_at` nulo |
| `e2e: entrada liberada e já utilizado` | UI | Mensagens exatas; campo limpo e focado |
| `e2e: não confirmado, inválido e código vazio` | UI | Mensagens exatas; nenhuma mensagem de R10 no vazio |
| `e2e: evento cancelado na gestão` | UI | "Evento cancelado"; outro evento continua inválido |
| `e2e: organizador B não vê o formulário` | UI | 404 sem "Código do ingresso" |
