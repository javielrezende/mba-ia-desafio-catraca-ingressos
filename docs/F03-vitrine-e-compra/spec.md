# Spec: Vitrine e compra

## 1. Technical Overview

**What.** A F03 abre o produto ao público e ao participante. A vitrine `/` lista os eventos à
venda (publicados), cada um com data e hora, local, preço e vagas disponíveis. A página pública
de cada evento, em `/eventos/[id]`, tem o formulário de compra de um ingresso: o participante
informa o número do cartão e a compra nasce `pending`, já ocupando a vaga. A resposta é imediata e
leva a pessoa a "Meus ingressos" (`/meus-ingressos`), que lista os ingressos comprados pela
vitrine, com o evento, o status pelo rótulo e o código. Um worker no próprio processo do app,
iniciado pelo `instrumentation.ts`, resolve cada pagamento do gateway simulado quando vence o
atraso sorteado na compra: aprova (`confirmed`) ou recusa (`declined`), e na recusa libera a vaga.

**Why.** A F03 é o ponto em que a lotação (R05, R07) deixa de ser um número estático da F02 e
passa a ser disputada. Por isso a reserva da vaga e a criação do ingresso acontecem numa transação
curta, cujo primeiro passo é o `UPDATE` condicional atômico em `events.reserved` (nunca "ler,
conferir e gravar"). O mesmo `UPDATE` devolve o preço vigente, que é gravado no ingresso como
valor pago (R03). O gateway responde de forma assíncrona (R06), então o resultado e o momento da
resposta são sorteados e gravados na compra, e o worker só aplica o resultado com
`UPDATE … WHERE status = 'pending'`. Assim, uma resposta que chegue depois de outra mudança de
status (o cancelamento da F06, por exemplo) não altera nada (R11). A função de compra é exposta
como serviço para que a API de parceiros (F04) venda na mesma lotação, pelo mesmo caminho atômico.

**Scope.**

**Included:**
- Tabela `tickets` (ingresso) com código único, evento, canal de venda, comprador, status, valor
  pago, final do cartão, resultado e vencimento da resposta do gateway e os momentos da compra e da
  resolução; migration versionada.
- Vitrine pública `/` (RF03.1, RF03.2, RF03.6): eventos `published` por data de início crescente,
  com vagas disponíveis e o botão "Comprar ingresso", ou "Ingressos esgotados" no lugar dele.
- Página pública do evento `/eventos/[id]` (RF03.3–RF03.6): detalhes, vagas e o formulário de
  compra para o participante; o visitante é levado a `/entrar` sem perder o evento (`next`);
  o organizador não compra.
- Compra (RF03.4, RF03.5, RF03.6, RF03.9, RF03.11): validação do cartão (16 dígitos) antes de
  qualquer escrita; reserva atômica; ingresso `pending` com código único e valor pago igual ao
  preço vigente; resposta sem esperar o gateway.
- Gateway simulado e worker de resolução (RF03.7, RF03.8): tabela de finais do brief; atraso
  multiplicado por `GATEWAY_DELAY_SCALE` (padrão 1); recusa libera a vaga.
- "Meus ingressos" (RF03.10): só os ingressos de vitrine do participante logado, com evento, data
  do evento, valor pago, status pelo rótulo e código; atualizado a cada recarga.
- Parâmetro `next` no cadastro (`/criar-conta`), para que o visitante que vem da compra volte ao
  evento depois de criar a conta (Error Handling do PRD: "sem perder o evento escolhido").
- Seed: ingressos reais para as vagas ocupadas dos eventos de exemplo e o evento esgotado
  `evt-a-esgotado`.
- Vagas disponíveis conforme R05 (`capacity - reserved` para evento publicado; zero para os
  demais), num utilitário único que a F04 e a F07 reaproveitam.

**Deferred:** nenhum (o PRD não divide a F03 em Core/Full).

**Excluded:**
- Rotas da API de parceiros (F04). A F03 entrega só o serviço de compra com canal `api` e o
  e-mail do comprador, que a F04 vai chamar.
- Check-in e registro de check-in (F05). A coluna de check-in fica para a F05.
- Passagem dos ingressos a `cancelled`/`refunded` no cancelamento do evento (F06). A F03 só
  exibe os rótulos "cancelado" e "estornado" e garante que o worker não toque em ingresso que não
  esteja `pending`.
- Painel do evento (F07).
- Atualização em tempo real (D06), mais de um ingresso por compra (D08), cancelamento ou
  transferência de ingresso pelo participante e gateway real (D07), todos fora de escopo no PRD.

**Input contracts (Consumes):**
- F01: conta de participante (`users.id`, `name`, `email`, `role = 'participant'`), sessão e
  `getCurrentUser()` / `requireParticipant()`; páginas `/entrar` e `/criar-conta`.
- F02: tabela `events` com `status`, `capacity`, `reserved`, `price_cents`, `organizer_id`,
  `starts_at`, `venue`, `name`; regra "à venda = `status = 'published'`"; edição de lotação com
  `reserved <= nova lotação` (BR-08 da F02), que passa a enxergar as vagas ocupadas reais.

**Output contracts (Provides):**
- Tabela `tickets` (id, código, evento, canal, comprador, status, valor pago, momento da compra),
  usada por F04, F05, F06 e F07.
- `availableSeats(event)` e o contador `events.reserved` mantido igual a pendentes + confirmados
  (F04, F07).
- Serviço `purchaseTicket(...)` com lotação garantida e resultado tipado, e o worker que resolve o
  pagamento (F04, F06).

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | A vitrine `/` é pública e lista só eventos com `status = 'published'`, ordenados por `starts_at` crescente (desempate por `created_at`). Cada cartão mostra nome (link para `/eventos/<id>`), data e hora `dd/mm/aaaa HH:mm`, local, preço `R$ 100,00` e a linha de vagas ("1 vaga disponível", "N vagas disponíveis", "0 vagas disponíveis") | RF03.1 (R02, A01) | GET `/` sem cookie: publicados presentes, rascunho e cancelado ausentes, ordem por data |
| BR-02 | Vagas disponíveis = `capacity - reserved` se `status = 'published'`; 0 em qualquer outro estado. `events.reserved` é sempre igual ao número de ingressos `pending` + `confirmed` do evento: só a compra o incrementa e só a recusa do gateway (e, na F06, o cancelamento) o decrementa | RF03.2 (R05) | Vitrine, página do evento e edição de lotação da F02 mostram o mesmo número |
| BR-03 | Só participante logado compra. Visitante vê o botão "Comprar ingresso" como link para `/entrar?next=%2Feventos%2F<id>`; organizador vê "Compras são feitas por contas de participante." e nenhum formulário. A server action repete a checagem: sem sessão → redirect para `/entrar?next=…`; organizador → recusa sem escrita | RF03.3 (A04) | Visitante e organizador não criam ingresso |
| BR-04 | O número do cartão é validado antes de qualquer escrita: espaços são removidos e o resto precisa casar `^\d{16}$`; caso contrário, "Informe um número de cartão com 16 dígitos." no campo, sem ingresso e sem vaga ocupada | RF03.4 (R06) | "123" e 15 dígitos recusados; vagas inalteradas |
| BR-05 | Compra = transação com (1) `UPDATE events SET reserved = reserved + 1 WHERE id = $1 AND status = 'published' AND reserved < capacity RETURNING price_cents` e (2) `INSERT` do ingresso `pending` com `price_cents` devolvido pelo passo 1. Nenhuma linha no passo 1 = recusa classificada por leitura posterior, sem escrita: evento inexistente ou não publicado → `event_not_available`; publicado e cheio → `sold_out` | RF03.5, RF03.6 (R06, R07) | Ingresso `pending` imediatamente; vagas nunca passam da lotação sob compras simultâneas |
| BR-06 | A precedência das recusas é: cartão inválido → evento indisponível → esgotado (mesma ordem da interface fixa da API de parceiros, que reusa o serviço) | RF03.4, RF03.6 + `docs/brief.md` | Evento cancelado e cheio recusa como indisponível |
| BR-07 | Sem vaga, a página do evento e a vitrine mostram "Ingressos esgotados" no lugar do botão "Comprar ingresso". Uma tentativa recusada por `sold_out` responde "Ingressos esgotados" no formulário, e a página passa a mostrar 0 vagas | RF03.6 (R07, A02, D05) | Texto exato "Ingressos esgotados"; nenhum ingresso criado |
| BR-08 | Uma tentativa sobre evento que deixou de estar à venda responde "Este evento não está mais à venda.", sem ingresso | Error Handling do PRD | Cancelar com a página aberta e tentar comprar |
| BR-09 | Gateway simulado, pelo final (4 últimos dígitos) do cartão: `0001` aprova, atraso de 2–5 s; `0002` recusa, 2–5 s; `0003` aprova, 30–40 s; `0004` recusa, 30–40 s; qualquer outro final recusa, 2–5 s. O resultado e o vencimento (`gateway_due_at = purchased_at + atraso × GATEWAY_DELAY_SCALE`) são sorteados e gravados na compra. Nenhuma chave de pagamento existe nem é lida | RF03.7 (R08, D07) | Cada final termina no status e na janela de tempo da tabela |
| BR-10 | O worker resolve os ingressos com `status = 'pending' AND gateway_due_at <= now()`. Aprovar: `UPDATE tickets SET status = 'confirmed', resolved_at = now() WHERE id = $1 AND status = 'pending'`. Recusar: na mesma transação, `UPDATE tickets SET status = 'declined', resolved_at = now() WHERE id = $1 AND status = 'pending' RETURNING event_id` e, se houve linha, `UPDATE events SET reserved = reserved - 1 WHERE id = $event AND reserved > 0` | RF03.8 (R08, R11) | Recusa libera a vaga; resposta tardia não muda ingresso que já não está `pending` |
| BR-11 | Cada ingresso tem um código de 8 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, com índice único. Colisão na inserção gera outro código (até 5 tentativas) | RF03.9 (R09) | Códigos distintos entre todos os ingressos |
| BR-12 | "Meus ingressos" exige participante (`requireParticipant`) e lista só ingressos `channel = 'storefront'` com `buyer_user_id` = usuário logado, do mais recente ao mais antigo, com Evento, Data do evento, Valor pago, Status (rótulo) e Código. Rótulos: `pending` → "pendente", `confirmed` → "confirmado", `declined` → "recusado", `cancelled` → "cancelado", `refunded` → "estornado" | RF03.10 (R09, A08, D04, D06) | Ingresso de outro participante e ingressos de canal API não aparecem; recarga mostra o status novo |
| BR-13 | `tickets.price_cents` é gravado uma vez, na compra, com o preço vigente devolvido pela reserva; editar o preço do evento depois não altera ingressos existentes | RF03.11 (R03) | "Valor pago" inalterado após mudança de preço |
| BR-14 | `/criar-conta` aceita `next` (filtrado por `safeNext`, como em `/entrar`); o link "Criar conta" de `/entrar` leva o mesmo `next`; após o cadastro, o redirect vai para `next` quando presente | Error Handling do PRD ("sem perder o evento escolhido") | Visitante cria conta a partir da compra e volta a `/eventos/<id>` |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Navegar na vitrine | Qualquer pessoa abre `/` | Vê os cartões; clica no nome ou em "Comprar ingresso" | Página `/eventos/<id>` |
| Comprar (participante) | Participante na página do evento com vaga | Digita "Número do cartão" → "Comprar ingresso" | Redirect para `/meus-ingressos?compra=<id>` com o aviso "Compra registrada. Recarregue a página para ver o status do pagamento."; ingresso "pendente" com código |
| Comprar como visitante | Visitante clica "Comprar ingresso" | `/entrar?next=/eventos/<id>` → entra (ou "Criar conta", que leva o `next`) | Volta a `/eventos/<id>` logado, com o formulário de compra |
| Cartão inválido | Envio com cartão fora de 16 dígitos | — | Mensagem no campo; valor digitado mantido; nenhuma vaga ocupada |
| Esgotado | Evento sem vaga, ou vaga acabou com a página aberta | Vitrine/página mostram "Ingressos esgotados" no lugar do botão; a tentativa tardia responde "Ingressos esgotados" | Nenhum ingresso criado |
| Acompanhar pagamento | Participante em "Meus ingressos" | Recarrega a página | Status passa de "pendente" a "confirmado" ou "recusado" |

**NFRs aplicáveis:**
- RNF01 (lotação sob concorrência): BR-05, com a reserva numa instrução só e o `CHECK (reserved <=
  capacity)` da F02 como defesa em profundidade. O serviço é o mesmo que a F04 usa na rajada.
- RNF02 (resposta sem esperar o gateway): a compra só grava; nenhum caminho da requisição espera
  o atraso.
- RNF03 (confirmado em até 5 s com `0001`): atraso rápido sorteado em [2000, 4500] ms e polling de
  200 ms, então a resolução acontece em no máximo ~4,7 s (decisão "Janelas de atraso").
- RNF07 (pagamento simulado por padrão): nenhuma chave, `GATEWAY_DELAY_SCALE` padrão 1; atraso
  reduzido só quando a variável é definida explicitamente (testes).
- RNF09 (status por recarga): `/`, `/eventos/[id]` e `/meus-ingressos` com
  `dynamic = "force-dynamic"`.

## 3. Architecture Impact

Componentes afetados:

- `src/db/schema.ts`, `src/db/migrations/0002_*.sql`: tabela `tickets`.
- `src/db/seed.ts`: ingressos da seed e o evento `evt-a-esgotado`.
- `src/lib/seats.ts`, `src/lib/ticket-code.ts`, `src/lib/validation.ts`: vagas, código e
  validação do cartão.
- `src/server/storefront/storefront.ts`: leituras da vitrine e da página do evento.
- `src/server/tickets/tickets.ts`, `src/server/tickets/actions.ts`: compra (serviço + action) e
  "Meus ingressos".
- `src/server/gateway/simulated.ts`, `src/server/gateway/worker.ts`, `src/instrumentation.ts`:
  gateway simulado e worker.
- `src/app/page.tsx`, `src/app/eventos/[id]/*`, `src/app/meus-ingressos/page.tsx`,
  `src/app/entrar/page.tsx`, `src/app/criar-conta/*`, `src/server/auth/actions.ts`: páginas.

```mermaid
graph TD
    V[Visitante ou participante] --> SHOW["src/app/page.tsx (vitrine)"]
    V --> EVT["src/app/eventos/[id]/page.tsx"]
    EVT --> FORM["purchase-form.tsx (client)"]
    FORM --> ACT["src/server/tickets/actions.ts"]
    ACT --> SES["requireParticipant / getCurrentUser (F01)"]
    ACT --> SVC["src/server/tickets/tickets.ts: purchaseTicket"]
    SHOW --> SF["src/server/storefront/storefront.ts"]
    EVT --> SF
    SVC --> GW["src/server/gateway/simulated.ts"]
    SVC --> DB[("Postgres: events, tickets")]
    SF --> DB
    MY["src/app/meus-ingressos/page.tsx"] --> SVC
    INS["src/instrumentation.ts"] --> WRK["src/server/gateway/worker.ts"]
    WRK --> DB
    F04["F04: API de parceiros"] -.->|"purchaseTicket(channel api)"| SVC
    F07["F07: painel"] -.->|"lê tickets e availableSeats"| DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Reserva da vaga | Transação curta: `UPDATE events … reserved = reserved + 1 WHERE … reserved < capacity RETURNING price_cents` e depois `INSERT` do ingresso; erro no `INSERT` desfaz a reserva | `SELECT … FOR UPDATE` ou contar ingressos antes de inserir | Contador a manter coerente (BR-02), em troca de uma instrução atômica sem lock explícito, como o `CLAUDE.md` exige para R07 |
| Resultado do gateway | Decidido na compra (final do cartão) e gravado com o vencimento; o worker só aplica o que já foi decidido | Chamar uma função "gateway" com `setTimeout` por compra | Sobrevive a restart do app (o polling retoma os vencidos) e é determinístico nos testes; o "gateway" é uma tabela de regras, não um processo |
| Worker | Polling a cada 200 ms no processo do app, iniciado uma vez pelo `register()` do `instrumentation.ts` (runtime Node), com guarda em `globalThis` contra duplo início e sem sobreposição de ciclos | Processo/container separado ou fila externa | Nenhum serviço novo no Compose, em troca de o worker parar quando o app para (aceitável: ambiente local) |
| Janelas de atraso | Rápido sorteado em [2000, 4500] ms; lento em [30000, 39500] ms; ambos × `GATEWAY_DELAY_SCALE` | [2000, 5000] e [30000, 40000] exatos | Fica dentro das janelas do brief e deixa ≥ 500 ms de folga para o polling e a recarga, para que "confirmado em até 5 s" e "recusado em até 40 s" valham sempre |
| Dados do cartão | Só os 4 últimos dígitos (`card_last4`) são gravados | Gravar o número inteiro | Suficiente para o gateway e para depuração; nenhum dado sensível no banco |
| Código do ingresso | 8 caracteres de um alfabeto de 32 símbolos sem `0`, `O`, `1` e `I` (40 bits), índice único e nova tentativa na colisão | UUID ou id sequencial | Fácil de ditar na portaria (F05); a colisão é rara e tratada |
| Onde a compra acontece | Página pública `/eventos/[id]` com o formulário; sucesso → redirect para `/meus-ingressos?compra=<id>` | Compra inline na vitrine | Endereço próprio para "com a página do evento aberta" (RF03.6) e para o `next` do visitante |
| Seed coerente | A seed cria ingressos reais (canal `api`) para as vagas ocupadas dos eventos de exemplo e remove os ingressos não declarados desses eventos a cada execução | Manter `reserved = 2` sem ingressos | `reserved` = pendentes + confirmados vale também na seed; rodar a seed apaga compras feitas nos eventos de exemplo (os eventos criados pela interface não são tocados) |
| Serviço para a F04 | `purchaseTicket({ eventId, channel, buyerUserId?, buyerEmail, cardNumber })` devolve `{ ok: true, ticket } \| { ok: false, reason }`, sem conhecer HTTP | Duplicar a lógica no route handler da F04 | Uma única implementação da lotação para os dois canais (RK02) |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Gate único `npm run gates` | Mesmo wrapper da F01/F02 | Entrevista |
| A-02 | A compra acontece em `/eventos/[id]`; a vitrine tem "Comprar ingresso" como link para essa página; depois da compra, redirect para `/meus-ingressos?compra=<id>` | O PRD não fixa telas | Entrevista |
| A-03 | Seed: 2 ingressos `confirmed` de canal `api` (comprador `comprador.seed@catraca.local`, códigos `SEEDMTA2` e `SEEDMTB3`) no `evt-a-ocupado`; evento novo `evt-a-esgotado` (id `evt_seedaesgotado`, A, "Sessão Esgotada", "Cine Pequeno", daqui a 25 dias às 20:00, lotação 1, R$ 40,00, publicado) com 1 ingresso `confirmed` de canal `api` (código `SEEDESG4`). Ids de ingresso fixos (`tkt_seedmeetup1`, `tkt_seedmeetup2`, `tkt_seedesgotado1`) | O `reserved = 2` da seed da F02 ficaria sem ingressos; o contrato precisa de um evento já esgotado | Entrevista |
| A-04 | Mensagens: "Informe um número de cartão com 16 dígitos." · "Ingressos esgotados" (literal do brief, sem ponto) · "Este evento não está mais à venda." · "Compras são feitas por contas de participante." · "Compra registrada. Recarregue a página para ver o status do pagamento." · "Não foi possível concluir a compra. Tente de novo." · "Evento não encontrado." (404 da página do evento) · "Nenhum evento à venda no momento." · "Você ainda não tem ingressos." | O brief só fixa "Ingressos esgotados" | Decisão do spec-writer |
| A-05 | Rótulos: botão "Comprar ingresso"; campo "Número do cartão"; colunas de "Meus ingressos" "Evento", "Data do evento", "Valor pago", "Status", "Código"; status em minúsculas como no brief ("pendente", "confirmado", "recusado", "cancelado", "estornado"); vagas "1 vaga disponível" / "N vagas disponíveis" | O brief fixa os rótulos de status; o resto é decisão | Brief + decisão do spec-writer |
| A-06 | O cartão aceita espaços entre os dígitos (removidos antes de validar); hífens e letras invalidam | "16 dígitos" sem formato de entrada | Decisão do spec-writer |
| A-07 | Página de evento não publicado (rascunho, cancelado ou id inexistente) responde 404 "Evento não encontrado.", sem nenhum dado do evento | Evitar vazar rascunhos (R02) | Decisão do spec-writer |
| A-08 | Organizador logado vê a vitrine e a página do evento, mas não o formulário de compra; "Meus ingressos" continua levando o organizador para `/organizador` (comportamento da F01) | A04 do PRD fala só de participante | Decisão do spec-writer |
| A-09 | O comprador de vitrine é gravado com `buyer_user_id` e com o e-mail da conta em `buyer_email`; ingressos `api` têm só `buyer_email` | Provides do PRD ("comprador") e D04 | Decisão do spec-writer |
| A-10 | Evento com data de início já passada continua à venda enquanto publicado (A07 do PRD deixa indefinido; o fluxo de validação só usa datas futuras) | A07 do PRD | PRD |
| A-11 | Rodar a seed (`npm run db:seed`, subida ou `db:reset`) devolve os eventos de exemplo e seus ingressos ao estado declarado, removendo os demais ingressos desses eventos | Estado de partida dos itens do contrato | Entrevista (A-03) |

**Restrições de produto (PRD Seções 8 e 10):** D01 → a vaga é ocupada na criação do ingresso
`pending`; D04 → ingressos `api` nunca aparecem em "Meus ingressos" (o filtro é por canal e por
`buyer_user_id`, nunca por e-mail); D05 → "Ingressos esgotados" no lugar do botão e como resposta;
D06 → nenhuma atualização em tempo real; D07 → só o gateway simulado; D08 → um ingresso por
compra, sem limite de compras. RK01 → reserva atômica e teste de concorrência no serviço; RK03 →
o worker só escreve em ingresso `pending`; RK08 → "Ingressos esgotados" e os rótulos de status
copiados do brief.

## 5. Component Overview

**Banco e seed:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/db/schema.ts` | Modificado | Schema Drizzle | Tabela `tickets`, constantes `TICKET_STATUSES`, `TICKET_CHANNELS`, tipos `Ticket`, `TicketStatus` |
| `src/db/migrations/0002_<nome>.sql` | Novo | Migration | Gerada por `npm run db:generate`; cria `tickets`, índices e checks (§7) |
| `src/db/seed.ts` | Modificado | Seed idempotente | `SEED_EVENTS` ganha `evt-a-esgotado`; `SEED_TICKETS` com os 3 ingressos de A-03; remove os ingressos não declarados dos eventos de exemplo e faz upsert dos declarados; `reserved` de cada evento de exemplo = ingressos declarados |

**Domínio:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/lib/seats.ts` | Novo | Vagas (R05) | `availableSeats({ status, capacity, reserved })`; `seatsLabel(n)` → "1 vaga disponível" / "N vagas disponíveis" |
| `src/lib/ticket-code.ts` | Novo | Código do ingresso | `newTicketCode()` (8 caracteres, alfabeto de BR-11, `crypto.randomInt`) |
| `src/lib/validation.ts` | Modificado | Validação | `TICKET_MESSAGES` (A-04); `parseCardNumber(raw)` → `{ ok: true, digits, last4 } \| { ok: false, error }` |
| `src/server/gateway/simulated.ts` | Novo | Gateway simulado | `decidePayment(last4, rng)` → `{ outcome: "approve" \| "decline", delayMs }` (BR-09, janelas da decisão); `delayScale()` lê `GATEWAY_DELAY_SCALE` (padrão 1, valor inválido = 1) |
| `src/server/storefront/storefront.ts` | Novo | Leituras públicas | `listEventsOnSale()`; `getEventOnSale(id)` (só `published`; `null` nos demais) |
| `src/server/tickets/tickets.ts` | Novo | Serviço de ingressos | `purchaseTicket(input)` (BR-04–BR-06, BR-11, BR-13), resultado `{ ok: true, ticket } \| { ok: false, reason: "invalid_card" \| "event_not_available" \| "sold_out" }`; `listStorefrontTicketsForUser(userId)` com o nome e a data do evento |
| `src/server/tickets/actions.ts` | Novo | Server action | `purchaseTicketAction(prev, formData)`: sessão (BR-03), `purchaseTicket` com canal `storefront`, tradução do `reason` para as mensagens de A-04, `redirect("/meus-ingressos?compra=<id>")` |
| `src/server/gateway/worker.ts` | Novo | Worker | `resolveDuePayments(now?, db?)` (BR-10, lote de até 100 por ciclo); `startPaymentWorker()` (intervalo de 200 ms, sem sobreposição, guarda em `globalThis`, log de erro sem derrubar o processo) |
| `src/instrumentation.ts` | Novo | Gancho de inicialização do Next | `register()`: com `NEXT_RUNTIME === "nodejs"`, importa e chama `startPaymentWorker()` |

**Frontend (App Router):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/app/page.tsx` | Modificado | Vitrine | `dynamic = "force-dynamic"`; título "Eventos à venda"; cartões de BR-01; "Comprar ingresso" (link) ou "Ingressos esgotados"; estado vazio |
| `src/app/eventos/[id]/page.tsx` | Novo | Página do evento | `getEventOnSale` → `notFound()`; detalhes; linha de vagas; por perfil: visitante (link para `/entrar?next=…`), organizador (aviso de A-04), participante (formulário) ou "Ingressos esgotados" quando não há vaga |
| `src/app/eventos/[id]/not-found.tsx` | Novo | 404 do evento | "Evento não encontrado." e link "Ver eventos à venda" |
| `src/app/eventos/[id]/purchase-form.tsx` | Novo | Formulário de compra (client) | `useActionState`; campo oculto `eventId`; "Número do cartão" (`inputMode="numeric"`, `autoComplete="cc-number"`, `noValidate`); erro no campo; mensagem de formulário ("Ingressos esgotados", "Este evento não está mais à venda.") |
| `src/app/meus-ingressos/page.tsx` | Modificado | Meus ingressos | `dynamic = "force-dynamic"`; aviso de compra registrada com `?compra=`; tabela de BR-12; estado vazio |
| `src/components/ticket-status.tsx` | Novo | Rótulo do status | Mapa de BR-12 |
| `src/app/entrar/page.tsx` | Modificado | Entrada | Link "Criar conta" leva `next` |
| `src/app/criar-conta/page.tsx`, `src/app/criar-conta/sign-up-form.tsx` | Modificado | Cadastro | Lê `next` (via `safeNext`) e o envia num campo oculto |
| `src/server/auth/actions.ts` | Modificado | Ações de conta | O cadastro redireciona para `next` quando presente |

**Testes e documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/integration/helpers.ts` | Modificado | Limpeza | `tickets` no `TRUNCATE` |
| `tests/e2e/helpers.ts` | Modificado | Helpers E2E | `createPublishedEvent(page, dados)`, `buyTicket(page, eventId, card)`, `signUpParticipant(page)` |
| `AGENTS.md`, `README.md` | Modificado | Documentação | Rotas da vitrine, do evento e de "Meus ingressos"; tabela de eventos e ingressos da seed; cartões do gateway e `GATEWAY_DELAY_SCALE` |

## 6. API Contracts

A F03 não expõe rotas JSON (a API de parceiros é da F04). Os entry-points são páginas públicas,
uma server action e o serviço de compra consumido pela F04.

**Páginas:**

| Método | Path | Acesso | Resposta |
|--------|------|--------|----------|
| GET | `/` | Público | 200, vitrine (BR-01) |
| GET | `/eventos/{id}` | Público | 200 se `published`; 404 "Evento não encontrado." para rascunho, cancelado ou inexistente |
| GET | `/meus-ingressos` | Participante | 200, lista (BR-12); visitante → `/entrar?next=%2Fmeus-ingressos` (F01) |
| GET | `/criar-conta?next={path}` | Público | 200, cadastro que volta a `{path}` |

**Server action `purchaseTicketAction`:**

| Field | Type | Required | Validation | Description |
|-------|------|----------|------------|-------------|
| `eventId` | `string` | Sim | até 100 caracteres | Evento da página |
| `cardNumber` | `string` | Sim | 16 dígitos após remover espaços | Número do cartão |

| Situação | Resultado |
|----------|-----------|
| Sucesso | Ingresso `pending`; `redirect("/meus-ingressos?compra=tkt_…")` |
| Sem sessão | `redirect("/entrar?next=%2Feventos%2F<eventId>")`, sem escrita |
| Organizador | Estado `{ formError: "Compras são feitas por contas de participante." }`, sem escrita |
| Cartão inválido | Estado `{ fieldErrors: { cardNumber: "Informe um número de cartão com 16 dígitos." } }` |
| `event_not_available` | Estado `{ formError: "Este evento não está mais à venda." }` |
| `sold_out` | Estado `{ formError: "Ingressos esgotados", soldOut: true }` |

**Serviço `purchaseTicket` (consumido pela F04):**

```json
{ "eventId": "evt_seedapublicado", "channel": "api", "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }
```

```json
{
  "ok": true,
  "ticket": {
    "id": "tkt_51xqk3m9q2x7a4b8",
    "code": "K7Q2M9XA",
    "eventId": "evt_seedapublicado",
    "channel": "api",
    "buyerUserId": null,
    "buyerEmail": "ana@example.com",
    "status": "pending",
    "priceCents": 10000,
    "purchasedAt": "2026-12-14T15:00:00.000Z"
  }
}
```

**Error Codes (campo `reason`):**

| Code | HTTP Status (na F04) | Description |
|------|----------------------|-------------|
| `invalid_card` | 422 | Cartão fora de 16 dígitos (a F04 também valida o corpo antes) |
| `event_not_available` | 404 | Evento inexistente, em rascunho ou cancelado |
| `sold_out` | 409 | Evento publicado sem vaga |

## 7. Data Model

**Table: `tickets`**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | `text` | Não | — | `tkt_…` (`newId("tkt")`) |
| `code` | `char(8)` | Não | — | Código único (BR-11) |
| `event_id` | `text` | Não | — | FK `events.id` |
| `channel` | `text` | Não | — | `storefront` \| `api` |
| `buyer_user_id` | `text` | Sim | — | FK `users.id`; preenchido só na vitrine |
| `buyer_email` | `varchar(254)` | Não | — | E-mail do comprador |
| `status` | `text` | Não | `'pending'` | `pending` \| `confirmed` \| `declined` \| `cancelled` \| `refunded` |
| `price_cents` | `integer` | Não | — | Valor pago (preço vigente na compra) |
| `card_last4` | `char(4)` | Não | — | Final do cartão |
| `gateway_outcome` | `text` | Não | — | `approve` \| `decline` |
| `gateway_due_at` | `timestamptz` | Não | — | Quando o gateway "responde" |
| `purchased_at` | `timestamptz` | Não | `now()` | Momento da compra |
| `resolved_at` | `timestamptz` | Sim | — | Momento da resposta aplicada |

**Indexes:**

| Index Name | Columns | Type | Propósito |
|------------|---------|------|---------|
| `tickets_code_key` | `code` | unique btree | Unicidade do código; busca no check-in (F05) |
| `tickets_event_idx` | `event_id, status` | btree | Contagens por evento (F06, F07) |
| `tickets_buyer_idx` | `buyer_user_id, purchased_at` | btree | "Meus ingressos" |
| `tickets_pending_due_idx` | `gateway_due_at` WHERE `status = 'pending'` | btree parcial | Polling do worker |

**Constraints:**

| Constraint | Type | Definition | Propósito |
|------------|------|------------|---------|
| `tickets_pkey` | PRIMARY KEY | `id` | — |
| `tickets_event_id_fkey` | FOREIGN KEY | `event_id REFERENCES events(id) ON DELETE RESTRICT` | Ingresso não fica sem evento |
| `tickets_buyer_user_id_fkey` | FOREIGN KEY | `buyer_user_id REFERENCES users(id) ON DELETE RESTRICT` | — |
| `tickets_channel_check` | CHECK | `channel IN ('storefront','api')` | Dois canais |
| `tickets_status_check` | CHECK | `status IN ('pending','confirmed','declined','cancelled','refunded')` | Cinco status do brief |
| `tickets_buyer_check` | CHECK | `(channel = 'storefront') = (buyer_user_id IS NOT NULL)` | Vitrine sempre tem conta; API nunca (D04) |
| `tickets_price_check` | CHECK | `price_cents > 0` | — |
| `tickets_outcome_check` | CHECK | `gateway_outcome IN ('approve','decline')` | — |

**Exemplo de Migration:**
```sql
CREATE TABLE tickets (
  id text PRIMARY KEY,
  code char(8) NOT NULL,
  event_id text NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  channel text NOT NULL CONSTRAINT tickets_channel_check CHECK (channel IN ('storefront','api')),
  buyer_user_id text REFERENCES users(id) ON DELETE RESTRICT,
  buyer_email varchar(254) NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT tickets_status_check CHECK (status IN ('pending','confirmed','declined','cancelled','refunded')),
  price_cents integer NOT NULL CONSTRAINT tickets_price_check CHECK (price_cents > 0),
  card_last4 char(4) NOT NULL,
  gateway_outcome text NOT NULL CONSTRAINT tickets_outcome_check CHECK (gateway_outcome IN ('approve','decline')),
  gateway_due_at timestamptz NOT NULL,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CONSTRAINT tickets_buyer_check CHECK ((channel = 'storefront') = (buyer_user_id IS NOT NULL))
);
CREATE UNIQUE INDEX tickets_code_key ON tickets (code);
CREATE INDEX tickets_event_idx ON tickets (event_id, status);
CREATE INDEX tickets_buyer_idx ON tickets (buyer_user_id, purchased_at);
CREATE INDEX tickets_pending_due_idx ON tickets (gateway_due_at) WHERE status = 'pending';
```

**Escritas de referência (forma, não código):**
- Reservar: `UPDATE events SET reserved = reserved + 1, updated_at = now() WHERE id = $id AND status = 'published' AND reserved < capacity RETURNING price_cents`.
- Criar: `INSERT INTO tickets (…) VALUES (…, 'pending', $price_cents_da_reserva, …)` na mesma transação.
- Aprovar: `UPDATE tickets SET status = 'confirmed', resolved_at = now() WHERE id = $id AND status = 'pending'`.
- Recusar: `UPDATE tickets SET status = 'declined', resolved_at = now() WHERE id = $id AND status = 'pending' RETURNING event_id` → `UPDATE events SET reserved = reserved - 1, updated_at = now() WHERE id = $event_id AND reserved > 0`.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Cartão sem 16 dígitos | `parseCardNumber` antes de qualquer escrita | Nada gravado; valor digitado mantido | "Informe um número de cartão com 16 dígitos." no campo | `invalid_card` |
| Evento sem vaga | `UPDATE` de reserva sem linha + leitura: publicado e cheio | Nenhum ingresso | "Ingressos esgotados" no formulário; a página passa a mostrar 0 vagas e "Ingressos esgotados" no lugar do botão | `sold_out` |
| Evento deixou de estar à venda (cancelado, ou id trocado num envio forçado) | `UPDATE` sem linha + leitura: inexistente ou não publicado | Nenhum ingresso | "Este evento não está mais à venda." | `event_not_available` |
| Página de evento não publicado | `getEventOnSale` devolve `null` | 404 sem dado do evento | "Evento não encontrado." | - |
| Visitante tenta comprar | Sem sessão na página ou na action | Redirect para `/entrar?next=/eventos/<id>` | Página de entrada, com "Criar conta" levando o `next` | - |
| Organizador tenta comprar | Papel `organizer` | Sem formulário; action recusa sem escrita | "Compras são feitas por contas de participante." | - |
| Pagamento recusado | Worker aplica `decline` | Ingresso `declined`; vaga liberada na mesma transação | "recusado" em "Meus ingressos" após recarregar; o evento volta a ter vaga | - |
| Resposta do gateway para ingresso que já não está `pending` (F06) | `UPDATE … WHERE status = 'pending'` sem linha | Nada muda; a vaga não é decrementada | — | - |
| Colisão de código | `23505` em `tickets_code_key` | Novo código, até 5 tentativas; depois, a transação falha e a reserva é desfeita | "Não foi possível concluir a compra. Tente de novo." | - |
| Falha do worker num ciclo | Exceção no `resolveDuePayments` | Log de erro; o próximo ciclo tenta de novo; o processo não cai | — | - |
| `GATEWAY_DELAY_SCALE` inválido | `Number.isFinite` falha ou valor ≤ 0 | Usa 1 | — | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o contrato aprovado por avaliação
independente, com o gateway no modo padrão (`GATEWAY_DELAY_SCALE` não definido). Os testes
automatizados podem encurtar o atraso com `GATEWAY_DELAY_SCALE` ou chamando
`resolveDuePayments(now)` com um relógio adiantado.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/unit/seats.test.ts` | Unit | `src/lib/seats.ts` | 100% |
| `tests/unit/ticket-code.test.ts` | Unit | `src/lib/ticket-code.ts` | 100% |
| `tests/unit/card-validation.test.ts` | Unit | `parseCardNumber` | 100% |
| `tests/unit/gateway.test.ts` | Unit | `src/server/gateway/simulated.ts` | 100% |
| `tests/integration/purchase.test.ts` | Integration | `purchaseTicket` | 90% |
| `tests/integration/worker.test.ts` | Integration | `resolveDuePayments` | 90% |
| `tests/integration/storefront.test.ts` | Integration | `listEventsOnSale`, `getEventOnSale`, `listStorefrontTicketsForUser` | 90% |
| `tests/integration/seed.test.ts` | Integration | Seed com ingressos | — |
| `tests/e2e/storefront.spec.ts` | E2E (Playwright) | Vitrine, página do evento, compra, esgotado | — |
| `tests/e2e/my-tickets.spec.ts` | E2E (Playwright) | "Meus ingressos" e pagamento com `GATEWAY_DELAY_SCALE` reduzido | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `availableSeats é zero fora de published` | R05 | draft/cancelled → 0; published → `capacity - reserved` |
| `seatsLabel singular e plural` | Texto | "1 vaga disponível", "0 vagas disponíveis", "2 vagas disponíveis" |
| `newTicketCode usa 8 caracteres do alfabeto` | Formato | Regex `^[A-HJ-NP-Z2-9]{8}$` em 1.000 códigos |
| `parseCardNumber aceita 16 dígitos com espaços` | Cartão | `"4000 0000 0000 0001"` → ok, `last4 = "0001"` |
| `parseCardNumber recusa 123, 15 e 17 dígitos e letras` | Cartão | Mensagem de A-04 |
| `decidePayment segue a tabela de finais` | Gateway | 0001/0003 approve; 0002/0004/0005 decline; atrasos dentro das janelas |
| `delayScale padrão 1 e inválido vira 1` | Configuração | `undefined`, `"abc"`, `"0"` → 1; `"0.01"` → 0,01 |
| `purchaseTicket cria pending com preço vigente e reserva` | Compra | `status = pending`, `price_cents = events.price_cents`, `reserved + 1` |
| `purchaseTicket recusa sold_out sem criar ingresso` | R07 | `reason = sold_out`; contagem de tickets inalterada |
| `purchaseTicket em rascunho, cancelado ou inexistente → event_not_available` | R02 | Inclusive cancelado e cheio (precedência) |
| `purchaseTicket com cartão inválido não reserva` | R06 | `reserved` inalterado |
| `30 compras simultâneas em lotação 5` | R07 | Exatamente 5 ok e 25 `sold_out`; `reserved = 5`; 5 tickets |
| `preço alterado depois não muda o valor pago` | R03 | `price_cents` do ticket antigo inalterado |
| `canal api grava só e-mail` | D04 | `buyer_user_id` nulo; não aparece em `listStorefrontTicketsForUser` |
| `resolveDuePayments aprova e recusa vencidos` | R08 | `confirmed`; `declined` com `reserved - 1` |
| `resolveDuePayments não toca não vencidos` | R06 | Continua `pending` |
| `resolveDuePayments ignora ingresso já cancelled` | R11 | Status e `reserved` inalterados |
| `seed: reserved igual a ingressos declarados e re-seed restaura` | Seed | `evt-a-ocupado` 2/2; `evt-a-esgotado` 1/1; compra extra removida no re-seed |
| `e2e: vitrine sem login, ordem e vagas` | UI | Publicados por data; sem rascunho/cancelado |
| `e2e: visitante vai para entrar e volta ao evento` | UI | `next` preservado no cadastro |
| `e2e: cartão inválido não cria ingresso` | UI | Mensagem; vagas inalteradas |
| `e2e: compra pendente e confirmada após recarga` | UI | "pendente" → "confirmado" (atraso reduzido) |
| `e2e: esgotado no lugar do botão e com a página aberta` | UI | "Ingressos esgotados" nos dois casos |
