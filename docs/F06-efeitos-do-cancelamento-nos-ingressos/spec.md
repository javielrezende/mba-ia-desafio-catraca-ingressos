# Spec: Efeitos do cancelamento nos ingressos

## 1. Technical Overview

**What.** A F06 faz o cancelamento de um evento (já entregue pela F02) se propagar aos ingressos
dele (já entregues pela F03): todo ingresso `confirmed` passa a `refunded` (rótulo "estornado") e
todo ingresso `pending` passa a `cancelled` (rótulo "cancelado"), qualquer que seja o canal de
venda. Ingressos `declined` continuam como estão. A passagem acontece na **mesma transação** que
grava o evento como cancelado, então já está valendo quando a página de gestão volta da
confirmação — bem dentro dos 10 segundos de R11. Um varredor no ciclo do worker do gateway
reaplica a mesma regra a qualquer ingresso de evento cancelado que ainda esteja `pending` ou
`confirmed`, como defesa em profundidade.

**Why.** A primeira tentativa de MVP deixava evento cancelado operando. O ponto delicado é a
corrida com o gateway simulado: um ingresso `pending` pode receber a resposta do pagamento no
mesmo instante do cancelamento, ou depois dele. A F03 já resolve pagamentos só com
`UPDATE … WHERE status = 'pending'`, de modo que uma resposta tardia não altera ingresso que deixou
de estar pendente (R11). A F06 fecha o outro lado: a passagem dos ingressos é **uma única
instrução** `UPDATE … SET status = CASE …` sobre `status IN ('pending','confirmed')`. Em
`READ COMMITTED`, se o worker confirmar um ingresso entre o início da transação de cancelamento e
essa instrução, o Postgres reavalia a linha já confirmada e o `CASE` a leva a `refunded`; se a
F06 chegar primeiro, o worker encontra o ingresso `cancelled` e não muda nada. Duas instruções
separadas ("estorna confirmados" e depois "cancela pendentes") abririam uma janela em que um
ingresso confirmado no meio ficaria `confirmed` num evento cancelado.

**Scope.**

**Included:**
- Passagem dos ingressos no cancelamento (RF06.1, RF06.2, RF06.5): `confirmed` → `refunded` e
  `pending` → `cancelled`, numa instrução só, dentro da transação de `cancelEvent`, para os dois
  canais (`storefront` e `api`).
- Zerar `events.reserved` na mesma transação, mantendo a invariante da F03 (`reserved` =
  ingressos `pending` + `confirmed`; depois do cancelamento não sobra nenhum).
- Imunidade à resposta tardia do gateway (RF06.3): a F03 já condiciona toda escrita do worker a
  `status = 'pending'`; a F06 garante, com testes, que nenhuma resposta posterior ao cancelamento
  muda o status, a vaga ou o valor do ingresso.
- Ingressos `declined` intocados (RF06.4, A10).
- Varredor de segurança no ciclo do worker: aplica a mesma passagem a ingressos `pending` ou
  `confirmed` de eventos já `cancelled` e zera o `reserved` desses eventos.
- "Meus ingressos" mostra "estornado" e "cancelado" ao recarregar (RF06.5): os rótulos já existem
  (F03, BR-12); a F06 só garante que os status chegam lá.
- Atualização do `AGENTS.md` e do `README.md` com a regra de cancelamento dos ingressos.

**Deferred:** nenhum (o PRD não divide a F06 em Core/Full).

**Excluded:**
- Cancelar o evento, a confirmação e a irreversibilidade (F02, já entregues).
- Exibir os status na consulta de ingresso da API de parceiros (F04): a F04 lê `tickets.status` e
  vai mostrar `refunded`/`cancelled` sem nada a mais da F06.
- Mensagem "Evento cancelado" no check-in (F05) e os números do painel, como Estornados e Receita
  (F07).
- Estorno financeiro de verdade (gateway real é fora de escopo, D07): "estornado" é um status do
  ingresso, não uma chamada de pagamento.
- Cancelamento ou transferência de ingresso pelo participante (fora de escopo no PRD).

**Input contracts (Consumes):**
- F02: `events.status = 'cancelled'`, `events.cancelled_at` e a função `cancelEvent(organizerId,
  eventId)` de `src/server/events/events.ts`, chamada pela ação "Confirmar cancelamento" da página
  de gestão.
- F03: tabela `tickets` (`event_id`, `channel`, `status`), o contador `events.reserved`, o worker
  `resolveDuePayments` e o loop `startPaymentWorker` (`src/server/gateway/worker.ts`), e
  `listStorefrontTicketsForUser` usada por "Meus ingressos".

**Output contracts (Provides):**
- Ingressos de evento cancelado só nos status `refunded`, `cancelled` ou `declined`, imunes a
  resposta tardia do gateway (consumido pela F07 para Estornados e Receita, e pela F04/F05 ao ler
  o status).
- `cancelEvent` devolve, no sucesso, quantos ingressos foram estornados e quantos foram
  cancelados.

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | O cancelamento aceito (`cancelEvent` com linha devolvida pelo `UPDATE` condicional da F02) e a passagem dos ingressos acontecem na mesma transação; se a passagem falhar, o evento continua `published` | RF06.1, RF06.2 (R11) | Depois do retorno de `cancelEvent`, nenhum ingresso do evento está `pending` ou `confirmed` |
| BR-02 | A passagem é uma única instrução: `UPDATE tickets SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END WHERE event_id = $1 AND status IN ('pending','confirmed')` | RF06.1, RF06.2, RF06.3 (R11) | Confirmado vira estornado; pendente vira cancelado; nenhum ingresso fica `confirmed` mesmo com o worker resolvendo ao mesmo tempo |
| BR-03 | A passagem não olha o canal: ingressos `storefront` e `api` do evento seguem a mesma regra | RF06.5 (R11, A08) | Ingressos dos dois canais estornados e cancelados |
| BR-04 | Ingressos `declined` não entram no `WHERE` e continuam `declined` | RF06.4 (A10) | Recusado antes do cancelamento segue "recusado" |
| BR-05 | Ingressos `refunded` e `cancelled` são terminais: nenhuma escrita do produto os altera. O worker só escreve em `status = 'pending'` (F03, BR-10), então a resposta tardia, aprovação ou recusa, não muda nada e não mexe em `events.reserved` | RF06.3 (R11), RK03 | 45 s após a compra lenta, o ingresso segue "cancelado"; `reserved` segue 0 |
| BR-06 | Na mesma transação, `events.reserved` passa a 0. As vagas disponíveis do evento cancelado já são 0 por R05 (`availableSeats` da F03); zerar o contador mantém a invariante `reserved` = pendentes + confirmados | RF06.1, RF06.2 + invariante da F03 (BR-02) | `reserved = 0` depois do cancelamento |
| BR-07 | Cancelamento recusado (rascunho, outro organizador, evento já cancelado, id inexistente) não toca nenhum ingresso | RF02.10 (F02) + R13 | Ingressos inalterados depois da recusa |
| BR-08 | O ciclo do worker (200 ms) roda, depois de resolver os pagamentos vencidos, o varredor `settleCancelledEvents`: a mesma passagem de BR-02 para todo ingresso `pending`/`confirmed` cujo evento está `cancelled`, e `reserved = 0` nesses eventos. Em operação normal ele não encontra nada (BR-01 já resolveu) | RF06.1, RF06.2 ("em até 10 segundos") | Ingresso deixado `pending` num evento cancelado é corrigido em menos de 1 s |
| BR-09 | "Meus ingressos" mostra o status novo pelo rótulo do brief ("estornado", "cancelado") ao recarregar, com o mesmo código, o mesmo evento e o mesmo valor pago | RF06.5 (R09, D06) | Recarregar a página depois do cancelamento |
| BR-10 | Só os ingressos do evento cancelado mudam; ingressos do mesmo participante em outros eventos ficam como estão | RF06.1, RF06.2 | Ingresso de outro evento segue "confirmado" |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Organizador cancela evento com vendas | "Cancelar evento" → "Confirmar cancelamento" na página de gestão | A ação da F02 chama `cancelEvent`; a transação cancela o evento, passa os ingressos e zera as vagas ocupadas | Página de gestão com "Cancelado" e "Este evento foi cancelado." (F02); ingressos já estornados ou cancelados |
| Participante confere o ingresso | Participante abre ou recarrega "Meus ingressos" depois do cancelamento | — | Ingresso que estava confirmado mostra "estornado"; pendente mostra "cancelado"; recusado mostra "recusado" |
| Pagamento responde depois | O vencimento do gateway de um ingresso cancelado chega | O worker tenta resolver com `WHERE status = 'pending'` e não encontra linha | O ingresso continua "cancelado"; nenhuma vaga é criada nem liberada |

**NFRs aplicáveis:**
- RNF04 (cancelamento propagado em até 10 s, sem reversão): BR-01 faz a passagem na própria
  requisição de cancelamento (milissegundos); BR-05 garante que resposta tardia não reverte;
  BR-08 cobre qualquer resíduo em menos de 1 s.
- RNF09 (status por recarga): "Meus ingressos" já é `force-dynamic` (F03); nada a acrescentar.
- RNF07 (gateway simulado no modo padrão): a F06 não muda o gateway; os testes automatizados que
  precisam de "resposta tardia" adiantam o relógio de `resolveDuePayments(now)` em vez de mudar o
  modo padrão.

## 3. Architecture Impact

Componentes afetados:

- `src/server/tickets/cancellation.ts` (novo): a passagem dos ingressos de um evento e o varredor.
- `src/server/events/events.ts` (modificado): `cancelEvent` passa a rodar numa transação que
  inclui a passagem e o zeramento de `reserved`.
- `src/server/gateway/worker.ts` (modificado): o ciclo chama o varredor depois de
  `resolveDuePayments`.
- `AGENTS.md`, `README.md` (modificados): regra do cancelamento dos ingressos.

```mermaid
graph TD
    ORG[Organizador] --> PAGE["src/app/organizador/eventos/[id] (F02)"]
    PAGE --> ACT["cancelEventAction (F02)"]
    ACT --> CANCEL["src/server/events/events.ts: cancelEvent"]
    CANCEL --> TX{{"transação"}}
    TX --> EVU["UPDATE events SET status cancelled, reserved 0"]
    TX --> SETTLE["src/server/tickets/cancellation.ts: settleEventTickets"]
    SETTLE --> DB[("Postgres: events, tickets")]
    EVU --> DB
    INS["src/instrumentation.ts"] --> LOOP["startPaymentWorker (F03)"]
    LOOP --> RES["resolveDuePayments: WHERE status pending"]
    LOOP --> SWEEP["settleCancelledEvents"]
    RES --> DB
    SWEEP --> DB
    PART[Participante] --> MY["src/app/meus-ingressos (F03)"]
    MY --> DB
    F07["F07: painel"] -.->|"lê refunded e cancelled"| DB
    F04["F04: GET ticket"] -.->|"lê status"| DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Quando os ingressos mudam | Na mesma transação do cancelamento (síncrono) | Marcar o evento e deixar o worker passar os ingressos no próximo ciclo | Transação um pouco maior (um `UPDATE` por evento, poucas dezenas de linhas), em troca de nenhum instante com evento cancelado e ingresso `confirmed` |
| Forma da passagem | Uma instrução com `CASE` sobre `status IN ('pending','confirmed')` | Duas instruções (confirmados, depois pendentes) | Nenhuma janela de corrida com o worker; a instrução é um pouco menos legível |
| Varredor de segurança | `settleCancelledEvents` no ciclo do worker, a cada 200 ms | Confiar só na transação | Uma consulta extra por ciclo (barata com o índice `tickets_event_idx`), em troca de autocorreção se algum caminho futuro cancelar sem passar por `cancelEvent` |
| Vagas ocupadas do evento cancelado | `reserved = 0` na transação | Deixar `reserved` com o valor antigo | Mantém a invariante da F03 que a F07 vai usar; as vagas disponíveis já eram 0 por R05 |
| Bloquear transições a partir de status terminais no banco | Não criar trigger; a regra vive nas escritas condicionais (worker e passagem só escrevem a partir de `pending`/`confirmed`) | Trigger que recusa sair de `refunded`/`cancelled` | Menos peças no banco; a garantia depende de toda escrita futura em `tickets` seguir o padrão condicional (registrado no `AGENTS.md`) |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Gate único `npm run gates` (lint + typecheck + Vitest + build), o wrapper que já executa os scripts individuais | Gates detectados no `package.json` e no `CLAUDE.md` | Auto-Accept: quality gates detectados (regra do wrapper) |
| A-02 | A passagem acontece na transação de `cancelEvent` (BR-01) e o varredor no worker é só defesa (BR-08) | O PRD fixa "em até 10 segundos", sem dizer como | Auto-Accept: decisão técnica com recomendação clara |
| A-03 | `cancelEvent` passa a devolver `{ ok: true, event, settlement: { refunded, cancelled } }` no sucesso; as recusas não mudam (`not_found`, `cancelled`, `invalid_state`) | A ação da F02 continua funcionando sem mudança; os testes leem as contagens | Auto-Accept: decisão técnica com recomendação clara |
| A-04 | A passagem não grava `resolved_at` nem outra coluna nova: o momento do cancelamento é `events.cancelled_at` (F02), e `resolved_at` continua sendo o momento da resposta do gateway, quando houve | Nenhuma necessidade de auditoria por ingresso no PRD | Auto-Accept: partial PRD spec |
| A-05 | Nenhuma tela muda: "Meus ingressos" já tem os rótulos "estornado" e "cancelado" (F03, BR-12), e o texto de confirmação da F02 ("O cancelamento é irreversível. …") fica como está, porque o contrato da F02 o verifica | O PRD não pede aviso novo na tela | Auto-Accept: decisão técnica com recomendação clara |
| A-06 | Quando a recusa do gateway é aplicada antes da passagem (corrida), o ingresso fica `declined` (conta como "recusado antes do cancelamento", RF06.4); quando a aprovação é aplicada antes, o ingresso termina `refunded` | O PRD não trata a corrida de milissegundos | Auto-Accept: partial PRD spec |
| A-07 | Superfícies do contrato: `Service` (a função `cancelEvent`, cujo consumidor fora da F06 é a ação de cancelamento da página de gestão da F02, e cujos status gravados a F07 lê), `Worker` (efeitos observados em "Meus ingressos" com o relógio real do gateway) e `E2E` (o critério da aresta F02/F03 → F06). Sem `HTTP API`: a consulta de ingresso da API é da F04, irmã fora do fecho; o canal `api` é coberto pelo `Service` | O PRD sinaliza interface ("Meus ingressos"), processamento assíncrono (gateway) e "qualquer canal de venda" | Auto-Accept: conjunto de superfícies ambíguo |
| A-08 | Os itens de "Meus ingressos" usam eventos criados pela interface no próprio item (`evt-novo`, como no contrato da F03) e as contas da seed; nenhum evento ou ingresso novo entra na seed; nenhum arquivo em `tests/fixtures/` é necessário | Convenção de seeding e fixtures dos contratos F02/F03 | Auto-Accept: decisão técnica com recomendação clara |
| A-09 | Os testes automatizados de "resposta tardia" usam `resolveDuePayments(now)` com o relógio adiantado (padrão de `tests/integration/worker.test.ts`); o E2E usa os tempos reais do gateway | RNF07: o modo padrão não muda | Auto-Accept: decisão técnica com recomendação clara |

**Restrições de produto (PRD Seções 8 e 10):** D02 → a passagem é definitiva; nenhum caminho
reverte `refunded`/`cancelled`. D04 → o canal não importa para a passagem (ingressos de parceiro
também são estornados), mas ingressos `api` continuam fora de "Meus ingressos". D06 → o
participante vê o status novo ao recarregar, sem tempo real. D07 → "estornado" não chama gateway
nenhum. RK02 → a passagem é testada junto com o cancelamento da F02 e a compra da F03, inclusive
pela página de gestão. RK03 → resposta tardia coberta por teste com cartão lento e cancelamento
antes da resposta.

## 5. Component Overview

**Domínio:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/server/tickets/cancellation.ts` | Novo | Efeitos do cancelamento | `settleEventTickets(tx, eventId)` → `{ refunded, cancelled }` (BR-02–BR-04, numa instrução só, contando pelo `RETURNING status`); `settleCancelledEvents(db?)` → `{ refunded, cancelled, events }` (BR-08: passagem por junção com `events.status = 'cancelled'` e `reserved = 0` nesses eventos, numa transação) |
| `src/server/events/events.ts` | Modificado | Ciclo do evento | `cancelEvent` vira transação: `UPDATE` condicional da F02 (agora também com `reserved = 0`) → `settleEventTickets`; tipo `CancelEventResult = { ok: true; event; settlement } \| { ok: false; reason }`; recusas inalteradas e sem tocar ingressos (BR-07) |
| `src/server/gateway/worker.ts` | Modificado | Worker do gateway | O ciclo de `startPaymentWorker` chama `settleCancelledEvents()` depois de `resolveDuePayments()`, com o mesmo tratamento de erro (log, sem derrubar o processo); `resolveDuePayments` não muda |

**Frontend:** nenhuma mudança (A-05). `src/server/events/actions.ts` continua chamando
`cancelEvent` e lendo só `ok`/`reason`.

**Testes e documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/integration/cancellation.test.ts` | Novo | Integração | Passagem, recusas, canais, resposta tardia, corrida com o worker, varredor (§9) |
| `tests/integration/events.test.ts` | Modificado | Integração | O teste de `cancelEvent` passa a conferir `settlement` e `reserved = 0` |
| `tests/e2e/cancellation.spec.ts` | Novo | E2E (Playwright) | Cancelar pela página de gestão e ver "estornado", "cancelado" e "recusado" em "Meus ingressos" |
| `AGENTS.md` | Modificado | Documentação | Regra "Ingressos (F03)" passa a citar a F06: `refunded`/`cancelled` na transação do cancelamento, instrução única com `CASE`, varredor no worker; toda escrita nova em `tickets` deve ser condicional ao status de origem |
| `README.md` | Modificado | Documentação | O que acontece com os ingressos quando o evento é cancelado |

**Database:** nenhuma migration. A F06 usa só colunas e índices existentes (`tickets.status`,
`tickets.event_id`, `tickets_event_idx`, `events.reserved`, `events.status`).

## 6. API Contracts

A F06 não expõe rotas HTTP. Os entry-points são a função de domínio `cancelEvent` (chamada pela
server action da F02) e o varredor chamado pelo worker.

**`cancelEvent(organizerId, eventId, db?)` — `src/server/events/events.ts`**

| Field | Type | Required | Validation | Description |
|-------|------|----------|------------|-------------|
| `organizerId` | `string` | Sim | — | Organizador logado (dono) |
| `eventId` | `string` | Sim | até 100 caracteres | Evento a cancelar |

Escritas (uma transação, forma e não código):
1. `UPDATE events SET status = 'cancelled', cancelled_at = now(), reserved = 0, updated_at = now() WHERE id = $eventId AND organizer_id = $organizerId AND status = 'published' RETURNING *`
2. Com linha: `UPDATE tickets SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END WHERE event_id = $eventId AND status IN ('pending','confirmed') RETURNING status`
3. Sem linha no passo 1: nenhuma escrita; a leitura de classificação da F02 escolhe a recusa.

**Response (sucesso):**

```json
{
  "ok": true,
  "event": { "id": "evt_k3m9q2x7a4b8c5d6", "status": "cancelled", "reserved": 0, "cancelledAt": "2026-12-14T15:00:10.000Z" },
  "settlement": { "refunded": 1, "cancelled": 1 }
}
```

**Response (recusa):**

```json
{ "ok": false, "reason": "invalid_state" }
```

**Error Codes (campo `reason`, inalterados da F02):**

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `not_found` | — (página: 404 "Evento não encontrado.") | Id inexistente ou evento de outro organizador |
| `cancelled` | — | Evento já cancelado |
| `invalid_state` | — | Evento em rascunho |

**`settleCancelledEvents(db?)` — `src/server/tickets/cancellation.ts`** (só o worker chama)

```json
{ "refunded": 0, "cancelled": 0, "events": 0 }
```

## 7. Data Model

Sem mudança de schema. A F06 define as transições de status que pertencem a ela sobre a tabela
`tickets` da F03:

| De | Para | Quem escreve | Condição |
|----|------|--------------|----------|
| `pending` | `confirmed` | Worker (F03) | `WHERE status = 'pending'` |
| `pending` | `declined` | Worker (F03) | `WHERE status = 'pending'`; `reserved - 1` |
| `pending` | `cancelled` | Cancelamento (F06) | evento cancelado na mesma transação |
| `confirmed` | `refunded` | Cancelamento (F06) | evento cancelado na mesma transação |
| `declined`, `cancelled`, `refunded` | — | ninguém | terminais |

**Invariantes depois da F06:**
- Evento `cancelled` → nenhum ingresso dele em `pending` ou `confirmed`, e `reserved = 0`.
- `events.reserved` = número de ingressos `pending` + `confirmed` do evento, em qualquer estado.

**Índice usado:** `tickets_event_idx (event_id, status)` atende a passagem por evento e a
junção do varredor.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Pagamento aprovado chega depois do cancelamento | `UPDATE … WHERE status = 'pending'` do worker sem linha | Nada muda; nenhuma vaga ou valor é criado | O ingresso continua "cancelado" em "Meus ingressos" | - |
| Pagamento recusado chega depois do cancelamento | Idem | Nada muda; `reserved` não é decrementado (fica 0) | O ingresso continua "cancelado" | - |
| Worker aprova no mesmo instante do cancelamento | Corrida de linha em `tickets` | A instrução única reavalia a linha já `confirmed` e a leva a `refunded` | "estornado" | - |
| Worker recusa no mesmo instante do cancelamento | Idem | A recusa aplicada antes fica `declined` (A-06); aplicada depois não acha linha `pending` | "recusado" ou "cancelado" | - |
| Falha na passagem dos ingressos | Exceção dentro da transação | Rollback: o evento continua `published` e a ação da F02 mostra o erro genérico | Página de gestão sem mudança de status | - |
| Cancelamento recusado (rascunho, já cancelado, outro dono) | `UPDATE` condicional da F02 sem linha | Nenhum ingresso tocado | Mensagens da F02 | `invalid_state`, `cancelled`, `not_found` |
| Ingresso `pending`/`confirmed` encontrado em evento já cancelado | Varredor no ciclo do worker | Mesma passagem de BR-02 e `reserved = 0` | Status corrigido na próxima recarga | - |
| Falha do varredor num ciclo | Exceção em `settleCancelledEvents` | Log de erro; o próximo ciclo tenta de novo; o processo não cai | — | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o contrato aprovado por avaliação
independente, com o gateway no modo padrão. Os testes de integração adiantam o relógio de
`resolveDuePayments(now)` para simular a resposta tardia; o E2E usa os tempos reais.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/integration/cancellation.test.ts` | Integration | `cancelEvent`, `settleEventTickets`, `settleCancelledEvents`, interação com `resolveDuePayments` | 95% |
| `tests/integration/events.test.ts` | Integration | `cancelEvent` (retorno com `settlement`) | — |
| `tests/e2e/cancellation.spec.ts` | E2E (Playwright) | Página de gestão + "Meus ingressos" | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `cancelEvent estorna confirmados dos dois canais` | Ingresso `storefront` e `api` confirmados | Ambos `refunded`; `settlement.refunded = 2` |
| `cancelEvent cancela pendentes dos dois canais` | Cartões 0003 nos dois canais | Ambos `cancelled`; `settlement.cancelled = 2` |
| `cancelEvent mantém recusados` | Cartão 0002 resolvido antes | `declined`; fora do `settlement` |
| `cancelEvent zera reserved` | Evento com pendentes e confirmados | `reserved = 0`; `availableSeats = 0` |
| `cancelEvent recusado não toca ingressos` | Rascunho, outro organizador, já cancelado | Status e `reserved` inalterados |
| `cancelEvent não toca ingressos de outro evento` | Dois eventos do mesmo organizador | Só os do evento cancelado mudam |
| `resposta tardia não muda cancelado` | 0003 e 0004 cancelados; `resolveDuePayments(now + 41 s)` | Continuam `cancelled`; resumo sem confirmados nem recusados; `reserved = 0` |
| `resposta tardia não muda estornado` | Confirmado → estornado; nova chamada do worker | Continua `refunded` |
| `corrida cancelamento × worker` | Vários pendentes vencidos; `cancelEvent` e `resolveDuePayments` em paralelo, repetido | Nenhum ingresso `pending`/`confirmed`; `reserved = 0` |
| `settleCancelledEvents corrige resíduo` | Ingresso forçado a `pending` num evento `cancelled` | Vira `cancelled`; `reserved = 0`; segunda chamada devolve zeros |
| `settleCancelledEvents ignora evento publicado` | Pendentes em evento `published` | Nada muda |
| `e2e: confirmado vira estornado` | 0001, espera "confirmado", cancela pela gestão | "estornado" ao recarregar em até 10 s |
| `e2e: pendente vira cancelado e continua após a resposta lenta` | 0003, cancela antes de 30 s | "cancelado" em até 10 s e aos 45 s (teste marcado como lento) |
| `e2e: recusado continua recusado` | 0002, espera "recusado", cancela | "recusado" depois do cancelamento |
