# Contract: Efeitos do cancelamento nos ingressos

*Gerado pelo spec-writer. Edições manuais são sobrescritas na regeneração.*

## Prerequisites

Estas condições descrevem o ambiente em que os itens deste contrato
são exercitados. Produzi-las faz parte da entrega da feature, junto
com a própria implementação — um contrato cujos prerequisites ainda
não estão atendidos não está falhando, ainda está sendo construído.
Depois que a feature for entregue, qualquer condição ausente interrompe
a execução dos itens até ser restaurada.

**Runtime services:**
- o produto está no ar, levantado por `npm run up` (serviços `db` — Postgres 16 — e `app` — Next.js com o worker do gateway simulado no mesmo processo), com migrations e seed aplicadas e o health-check aprovado
- há um navegador Chromium disponível para os itens de `Worker` e `E2E`, capaz de manter mais de uma sessão independente ao mesmo tempo (contextos separados, cada um com o próprio cookie)
- para os itens de `Service`, o código do projeto roda no host contra o Postgres do produto (`DATABASE_URL` apontando para `localhost:$DB_PORT`), com as dependências instaladas (`npm ci`)
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed. Used by: SVC-CANCEL-01, SVC-CANCEL-02, SVC-CANCEL-03, SVC-CANCEL-05, SVC-CANCEL-07, WRK-CANCEL-01, WRK-CANCEL-02, WRK-CANCEL-03, WRK-CANCEL-04, WRK-CANCEL-05, WRK-CANCEL-06, E2E-CANCEL-01.
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: SVC-CANCEL-01, SVC-CANCEL-02, SVC-CANCEL-03, SVC-CANCEL-04, SVC-CANCEL-05, SVC-CANCEL-06, SVC-CANCEL-07, SVC-CANCEL-08, WRK-CANCEL-01, WRK-CANCEL-02, WRK-CANCEL-03, WRK-CANCEL-04, WRK-CANCEL-05, WRK-CANCEL-06, E2E-CANCEL-01.
- `org-b` — conta de organizador "Bruno Organizador", e-mail `organizador.b@catraca.local`, senha `catraca-org-b`, criada pela seed. Used by: SVC-CANCEL-05.
- `evt-novo` — evento publicado de `org-a` criado especificamente para o item, com nome único por execução (o prefixo indicado no item seguido de um sufixo), início daqui a 30 dias às 20:00, lotação 5 e preço R$ 50,00 salvo quando o item diz outra coisa, sem nenhum ingresso no começo do item; quando um item pede mais de um, cada um tem o próprio nome. Used by: SVC-CANCEL-01, SVC-CANCEL-02, SVC-CANCEL-03, SVC-CANCEL-04, SVC-CANCEL-05, SVC-CANCEL-06, SVC-CANCEL-07, SVC-CANCEL-08, WRK-CANCEL-01, WRK-CANCEL-02, WRK-CANCEL-03, WRK-CANCEL-04, WRK-CANCEL-05, WRK-CANCEL-06.
- todo item parte das contas da seed e de eventos criados para ele, e não do estado deixado por outro item

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o gateway roda no modo padrão, no app e no host: `GATEWAY_DELAY_SCALE` não está definida ou vale `1`; nenhuma chave de pagamento existe ou é necessária
- o cookie de sessão se chama `catraca_session`; uma sessão de uma conta é obtida entrando com as credenciais dela em `/entrar`
- a lista do participante fica em `/meus-ingressos`, com uma linha por ingresso (evento, data do evento, valor pago, status pelo rótulo e código); a página de gestão fica em `/organizador/eventos/<id do evento>`, onde "Cancelar evento" abre a confirmação e "Confirmar cancelamento" cancela; a página pública do evento fica em `/eventos/<id do evento>` com o campo "Número do cartão" e o botão "Comprar ingresso"
- "comprar pela vitrine" é preencher "Número do cartão" na página pública do evento e clicar em "Comprar ingresso"; "esperar confirmado" (ou "recusado") é recarregar `/meus-ingressos` até a linha mostrar esse status
- os instantes "em até N s" contam a partir do clique em "Confirmar cancelamento"; os instantes "N s após a compra" contam a partir do clique em "Comprar ingresso" daquela compra
- os serviços exercitados são `cancelEvent(organizerId, eventId)` de `src/server/events/events.ts` (que devolve `{ ok: true, event, settlement: { refunded, cancelled } }` ou `{ ok: false, reason }`), `purchaseTicket` de `src/server/tickets/tickets.ts`, `resolveDuePayments(now)` de `src/server/gateway/worker.ts` (que aplica as respostas do gateway vencidas até `now`) e `availableSeats` de `src/lib/seats.ts`; um evento publicado é criado por `createEvent` seguido de `publishEvent` de `src/server/events/events.ts`
- "confirmado pelo gateway" num item de `Service` é o ingresso comprado com o cartão "4000000000000001" depois de `resolveDuePayments` com o relógio 6 s à frente; "recusado pelo gateway" é o mesmo com o cartão "4000000000000002"

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF06.1, RF06.5; R11) Evento com ingresso confirmado (cartão 4000000000000001) comprado na vitrine: em até 10 segundos após o cancelamento, "Meus ingressos" mostra o ingresso como "estornado". | WRK-CANCEL-01, SVC-CANCEL-01, WRK-CANCEL-06 |
| (RF06.2, RF06.5; R11) Evento com ingresso pendente (cartão 4000000000000003) comprado na vitrine: em até 10 segundos após o cancelamento, "Meus ingressos" mostra o ingresso como "cancelado". | WRK-CANCEL-02, SVC-CANCEL-02 |
| (RF06.3; R11) Passados 45 segundos da compra com o cartão 4000000000000003, o ingresso cancelado continua "cancelado"; um ingresso pendente com o cartão 4000000000000004 cancelado antes da resposta também continua "cancelado". | WRK-CANCEL-03, WRK-CANCEL-04, SVC-CANCEL-04, SVC-CANCEL-08 |
| (RF06.4; R11) Ingresso recusado (cartão 4000000000000002) antes do cancelamento continua "recusado" após o cancelamento. | WRK-CANCEL-05, SVC-CANCEL-03 |
| (EDGE F02→F06; EDGE F03→F06; R11) Num evento publicado, um participante compra pela vitrine com o cartão 4000000000000001 (aguarda "confirmado") e com o cartão 4000000000000003; o organizador cancela o evento pela página de gestão antes de 30 segundos da segunda compra. Em até 10 segundos, "Meus ingressos" mostra "estornado" e "cancelado"; 45 segundos após a segunda compra, ela continua "cancelado". | E2E-CANCEL-01 |

## Service

**Verification mode:** Invocar as funções públicas diretamente, no mesmo processo, contra o banco do produto; verificar o valor retornado e o status persistido dos ingressos e do evento (o consumidor externo de `cancelEvent` é a ação "Confirmar cancelamento" da página de gestão, da F02, e os status que ela grava são lidos pelo painel da F07).

### Cancel event

**Common given:** o banco está migrado e com a seed aplicada; um `evt-novo` "Cancelável" de `org-a` foi criado e publicado para o item; os ingressos de vitrine são comprados com `purchaseTicket` no canal `storefront` em nome de `paula`, e os de parceiro no canal `api` com `buyerEmail` "ana@example.com".

#### `SVC-CANCEL-01` — confirmados dos dois canais viram estornados
- given: (default), e o evento tem um ingresso de vitrine e um de parceiro, ambos confirmados pelo gateway
- when: chamar `cancelEvent` com o id de `org-a` e o id do evento
- then:
  - o resultado é `ok: true` com `settlement` `{ refunded: 2, cancelled: 0 }`
  - o ingresso de vitrine está no status `refunded`
  - o ingresso de parceiro está no status `refunded`
  - o evento está `cancelled` com `reserved` 0

#### `SVC-CANCEL-02` — pendentes dos dois canais viram cancelados
- given: (default), e o evento tem um ingresso de vitrine e um de parceiro, ambos comprados com o cartão "4000000000000003" e ainda `pending`
- when: chamar `cancelEvent` com o id de `org-a` e o id do evento
- then:
  - o resultado é `ok: true` com `settlement` `{ refunded: 0, cancelled: 2 }`
  - o ingresso de vitrine está no status `cancelled`
  - o ingresso de parceiro está no status `cancelled`
  - o evento tem `reserved` 0

#### `SVC-CANCEL-03` — recusado antes do cancelamento continua recusado
- given: (default), e o evento tem um ingresso de vitrine recusado pelo gateway e um de vitrine confirmado pelo gateway
- when: chamar `cancelEvent` com o id de `org-a` e o id do evento
- then:
  - o resultado é `ok: true` com `settlement` `{ refunded: 1, cancelled: 0 }`
  - o ingresso recusado continua no status `declined`
  - o ingresso confirmado está no status `refunded`

#### `SVC-CANCEL-04` — resposta do gateway depois do cancelamento não muda nada
- given: (default), e o evento tem dois ingressos de parceiro ainda `pending`, um comprado com o cartão "4000000000000003" e outro com "4000000000000004"; `cancelEvent` já foi chamado com sucesso para o evento
- when: chamar `resolveDuePayments` com o relógio 41 s à frente da compra
- then:
  - nenhum dos dois ingressos foi confirmado nem recusado por essa chamada
  - o ingresso do cartão "4000000000000003" continua `cancelled`
  - o ingresso do cartão "4000000000000004" continua `cancelled`
  - o evento continua com `reserved` 0
  - `availableSeats` do evento é 0

#### `SVC-CANCEL-05` — cancelamento recusado não toca os ingressos
- given: (default), e o evento tem um ingresso de vitrine confirmado pelo gateway e um de parceiro comprado com o cartão "4000000000000003", ainda `pending`
- when: chamar `cancelEvent` com o id de `org-b` e o id do evento
- then:
  - o resultado é `ok: false` com `reason` `not_found`
  - o ingresso de vitrine continua `confirmed`
  - o ingresso de parceiro continua `pending`
  - o evento continua `published` com `reserved` 2

#### `SVC-CANCEL-06` — segundo cancelamento não altera os ingressos já tratados
- given: (default), e o evento tem um ingresso de parceiro confirmado pelo gateway; `cancelEvent` já foi chamado com sucesso para o evento
- when: chamar `cancelEvent` de novo com o id de `org-a` e o id do evento
- then:
  - o resultado é `ok: false` com `reason` `cancelled`
  - o ingresso continua `refunded`

#### `SVC-CANCEL-07` — ingressos de outro evento não mudam
- given: (default), e outro `evt-novo` "Mantido" de `org-a`, publicado; cada um dos dois eventos tem um ingresso de vitrine de `paula` confirmado pelo gateway
- when: chamar `cancelEvent` com o id de `org-a` e o id de "Cancelável"
- then:
  - o ingresso de "Cancelável" está `refunded`
  - o ingresso de "Mantido" continua `confirmed`
  - "Mantido" continua `published` com `reserved` 1

#### `SVC-CANCEL-08` — cancelamento ao mesmo tempo que a resposta do gateway
- given: (default), mas o evento tem lotação 10, com 10 ingressos de parceiro comprados com o cartão "4000000000000001" e ainda `pending`, todos com a resposta do gateway vencida em relação a um relógio 6 s à frente
- when: disparar ao mesmo tempo `cancelEvent` (id de `org-a`, id do evento) e `resolveDuePayments` com o relógio 6 s à frente
- then:
  - `cancelEvent` devolve `ok: true`
  - nenhum dos 10 ingressos está `pending` nem `confirmed`
  - cada um dos 10 ingressos está `refunded` ou `cancelled`
  - o evento tem `reserved` 0
- notes: repetir a disputa algumas vezes, com eventos novos; o resultado vale em todas as repetições

## Worker

**Verification mode:** Cancelar o evento pela página de gestão, com o gateway no modo padrão; observar, recarregando "Meus ingressos" de `paula` nos instantes indicados, o efeito do cancelamento e de qualquer resposta posterior do gateway sobre os ingressos.

### Cancellation effects

**Common given:** `paula` está logada numa sessão do navegador e `org-a` em outra; um `evt-novo` "Cancelamento" foi criado e publicado por `org-a`; `paula` compra pela vitrine os ingressos indicados no item; `org-a` está na página de gestão do evento.

#### `WRK-CANCEL-01` — confirmado vira estornado em até 10 segundos
- given: (default), e `paula` comprou com o cartão "4000000000000001" e esperou confirmado, anotando o código da linha
- when: como `org-a`, clicar em "Cancelar evento" e "Confirmar cancelamento"
- then:
  - recarregando `$WEB/meus-ingressos` em até 10 s, a linha de "Cancelamento…" mostra exatamente o status "estornado"
  - essa linha mostra o mesmo código anotado
  - essa linha mostra o valor pago "R$ 50,00"
  - essa linha não mostra "confirmado"

#### `WRK-CANCEL-02` — pendente vira cancelado em até 10 segundos
- given: (default), e `paula` comprou com o cartão "4000000000000003", e a linha mostra "pendente" com o código anotado
- when: como `org-a`, até 20 s após a compra, clicar em "Cancelar evento" e "Confirmar cancelamento"
- then:
  - recarregando `$WEB/meus-ingressos` em até 10 s, a linha de "Cancelamento…" mostra exatamente o status "cancelado"
  - essa linha mostra o mesmo código anotado
  - essa linha não mostra "pendente"

#### `WRK-CANCEL-03` — aprovação lenta depois do cancelamento não muda o status
- given: (default), e `paula` comprou com o cartão "4000000000000003"; como `org-a`, o evento foi cancelado até 20 s após a compra
- when: recarregar `$WEB/meus-ingressos` 45 s após a compra
- then:
  - a linha de "Cancelamento…" mostra exatamente o status "cancelado"
  - essa linha não mostra "confirmado"
  - recarregando de novo 60 s após a compra, a linha continua "cancelado"

#### `WRK-CANCEL-04` — recusa lenta depois do cancelamento não muda o status
- given: (default), e `paula` comprou com o cartão "4000000000000004"; como `org-a`, o evento foi cancelado até 20 s após a compra
- when: recarregar `$WEB/meus-ingressos` 45 s após a compra
- then:
  - a linha de "Cancelamento…" mostra exatamente o status "cancelado"
  - essa linha não mostra "recusado"

#### `WRK-CANCEL-05` — recusado antes do cancelamento continua recusado
- given: (default), e `paula` comprou com o cartão "4000000000000002" e esperou recusado
- when: como `org-a`, clicar em "Cancelar evento" e "Confirmar cancelamento"
- then:
  - recarregando `$WEB/meus-ingressos` 10 s depois, a linha de "Cancelamento…" mostra exatamente o status "recusado"
  - essa linha não mostra "cancelado"
  - essa linha não mostra "estornado"

#### `WRK-CANCEL-06` — só os ingressos do evento cancelado mudam
- given: (default), e outro `evt-novo` "Mantido" foi criado e publicado por `org-a`; `paula` comprou um ingresso de cada evento com o cartão "4000000000000001" e esperou os dois confirmados
- when: como `org-a`, na página de gestão de "Cancelamento…", clicar em "Cancelar evento" e "Confirmar cancelamento"
- then:
  - recarregando `$WEB/meus-ingressos` em até 10 s, a linha de "Cancelamento…" mostra "estornado"
  - a linha de "Mantido…" continua "confirmado"

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados, com o gateway no modo padrão; conduzi-lo pelo navegador como o organizador e a participante fariam, em sessões simultâneas; verificar o comportamento entre a página de gestão (F02), a compra pela vitrine (F03) e "Meus ingressos" após recarregar.

### Cancellation journey

#### `E2E-CANCEL-01` — cancelamento pela página de gestão estorna e cancela os ingressos da vitrine
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão e `paula` em outra
- when: como `org-a`, criar o evento "Fim de Festa" + sufixo único (local "Bar da Esquina", lotação 5, preço "50,00", início daqui a 30 dias às 20:00) e clicar em "Publicar"; como `paula`, comprar pela vitrine com o cartão "4000000000000001" e esperar confirmado, depois comprar com o cartão "4000000000000003", anotando os dois códigos; como `org-a`, antes de 30 s da segunda compra, clicar em "Cancelar evento" e "Confirmar cancelamento"; como `paula`, recarregar `$WEB/meus-ingressos` em até 10 s após o cancelamento e de novo 45 s após a segunda compra
- then:
  - a página de gestão mostra o status "Cancelado"
  - recarregando em até 10 s, a linha com o primeiro código mostra "estornado"
  - recarregando em até 10 s, a linha com o segundo código mostra "cancelado"
  - recarregando 45 s após a segunda compra, a linha com o segundo código continua "cancelado"
  - recarregando 45 s após a segunda compra, a linha com o primeiro código continua "estornado"
