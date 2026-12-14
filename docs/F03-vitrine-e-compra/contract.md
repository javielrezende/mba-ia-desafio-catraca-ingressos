# Contract: Vitrine e compra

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
- há um navegador Chromium disponível para os itens de `UI`, `Worker` e `E2E`, capaz de manter mais de uma sessão independente ao mesmo tempo (contextos separados, cada um com o próprio cookie)
- para os itens de `Service`, o código do projeto roda no host contra o Postgres do produto (`DATABASE_URL` apontando para `localhost:$DB_PORT`), com as dependências instaladas (`npm ci`)
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed, sem nenhum ingresso. Used by: API-PURCHASE-01, API-PURCHASE-02, API-PURCHASE-03, API-PURCHASE-04, UI-PURCHASE-02, UI-PURCHASE-03, UI-PURCHASE-04, UI-PURCHASE-05, UI-PURCHASE-06, UI-SOLDOUT-02, UI-SOLDOUT-03, UI-TICKETS-01, UI-TICKETS-02, UI-TICKETS-03, WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03, WRK-PAYMENT-04, WRK-PAYMENT-05, WRK-PAYMENT-06, E2E-CAPACITY-01, E2E-CANCELLED-01, E2E-CODES-01, E2E-CONCURRENCY-01.
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: API-PURCHASE-04, UI-PURCHASE-07, UI-TICKETS-03, E2E-JOURNEY-01, E2E-CAPACITY-01, E2E-CANCELLED-01.
- `participante-novo` — conta de participante criada pelo cadastro em `/criar-conta`, com nome, e-mail único por execução e senha de pelo menos 8 caracteres, sem nenhum ingresso; quando um item pede mais de uma, cada uma tem o próprio e-mail. Used by: UI-SOLDOUT-03, UI-TICKETS-01, UI-TICKETS-04, E2E-CONCURRENCY-01.
- `evt-a-rascunho` — evento de `org-a` em rascunho: nome "Ensaio da Ana", local "Teatro Municipal", início daqui a 30 dias às 20:00, lotação 2, preço R$ 100,00, nenhuma vaga ocupada. Used by: API-SHOWCASE-01, API-EVENT-02, API-PURCHASE-03, SVC-PURCHASE-04.
- `evt-a-publicado` — evento de `org-a` publicado: nome "Show da Ana" (id `evt_seedapublicado`), local "Bar do Centro", início daqui a 30 dias às 21:00, lotação 2, preço R$ 100,00, nenhuma vaga ocupada e nenhum ingresso. Used by: SVC-PURCHASE-01, API-SHOWCASE-01, API-EVENT-01, API-PURCHASE-01, API-PURCHASE-02, API-PURCHASE-03, API-PURCHASE-04, UI-SHOWCASE-01, UI-SHOWCASE-02, UI-PURCHASE-01, UI-PURCHASE-02, UI-PURCHASE-03, UI-PURCHASE-04, UI-PURCHASE-05, E2E-CODES-01.
- `evt-a-cancelado` — evento de `org-a` cancelado: nome "Festa Suspensa", local "Clube da Esquina", início daqui a 45 dias às 22:00, lotação 5, preço R$ 30,00. Used by: SVC-PURCHASE-03, SVC-SEATS-01, API-SHOWCASE-01, API-EVENT-03, API-PURCHASE-02.
- `evt-a-ocupado` — evento de `org-a` publicado: nome "Meetup Lotado", local "Coworking Central", início daqui a 20 dias às 19:00, lotação 3, preço R$ 20,00, com 2 ingressos confirmados vendidos pelo canal de parceiros (comprador `comprador.seed@catraca.local`, códigos `SEEDMTA2` e `SEEDMTB3`), que respondem pelas 2 vagas ocupadas. Used by: SVC-SEATS-01, API-SHOWCASE-01, UI-SHOWCASE-02, UI-TICKETS-02, E2E-CODES-01.
- `evt-a-esgotado` — evento de `org-a` publicado: nome "Sessão Esgotada", local "Cine Pequeno", início daqui a 25 dias às 20:00, lotação 1, preço R$ 40,00, com 1 ingresso confirmado vendido pelo canal de parceiros (comprador `comprador.seed@catraca.local`, código `SEEDESG4`), que responde pela única vaga. Used by: SVC-PURCHASE-08, SVC-SEATS-01, API-SHOWCASE-01, UI-SHOWCASE-02, UI-SOLDOUT-01, UI-SOLDOUT-02, UI-TICKETS-02, E2E-CODES-01.
- `evt-b-publicado` — evento de "Bruno Organizador" publicado: nome "Workshop do Bruno", local "Sala Dois", início daqui a 40 dias às 10:00, lotação 10, preço R$ 50,00, nenhuma vaga ocupada. Used by: API-SHOWCASE-01, UI-SHOWCASE-02, UI-PURCHASE-07, E2E-CODES-01.
- `evt-novo` — evento publicado de `org-a` criado especificamente para o item, com nome único por execução (o prefixo indicado no item seguido de um sufixo), início daqui a 30 dias às 20:00, a lotação e o preço indicados no item, nenhuma vaga ocupada no começo do item. Used by: SVC-PURCHASE-02, UI-SOLDOUT-03, UI-TICKETS-01, UI-TICKETS-03, WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03, WRK-PAYMENT-04, WRK-PAYMENT-05, WRK-PAYMENT-06, E2E-CAPACITY-01, E2E-CANCELLED-01, E2E-CONCURRENCY-01.
- todo item parte dos eventos de exemplo exatamente no estado declarado acima, e não do estado deixado por outro item; os eventos de exemplo e seus ingressos voltam a esse estado a cada execução da seed

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o gateway roda no modo padrão: `GATEWAY_DELAY_SCALE` não está definida ou vale `1`; nenhuma chave, segredo ou variável de pagamento existe ou é necessária
- o cookie de sessão se chama `catraca_session`; um cookie válido de uma conta é obtido entrando com as credenciais dela em `/entrar`
- o fuso do app é `America/Sao_Paulo`; a vitrine, a página do evento e "Meus ingressos" exibem a data e hora no formato `dd/mm/aaaa HH:mm` e os valores no formato `R$ 100,00`, com espaço comum entre `R$` e o número
- a vitrine fica em `/`, a página pública de um evento em `/eventos/<id do evento>` e a lista do participante em `/meus-ingressos`; a página de gestão da F02 fica em `/organizador/eventos/<id do evento>`
- o formulário de compra da página do evento envia o identificador do evento num campo `eventId` e o número do cartão num campo `cardNumber`; um "envio forçado" é o reenvio desse formulário, obtido por `paula` na página de um evento à venda, com o cookie indicado no item (ou sem cookie) e, quando o item diz, com o valor de `eventId` trocado
- os instantes "em até N s" e "após N s" dos itens contam a partir do clique em "Comprar ingresso" (ou da chamada do serviço)
- o serviço de compra é a função `purchaseTicket` de `src/server/tickets/tickets.ts`, e o cálculo de vagas é `availableSeats` de `src/lib/seats.ts`

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF03.1; R02) A vitrine, sem login, lista os eventos publicados com nome, data e hora, local, preço e vagas disponíveis, do mais próximo ao mais distante; rascunhos e cancelados não aparecem. | API-SHOWCASE-01, UI-SHOWCASE-01, UI-SHOWCASE-02, API-EVENT-02, API-EVENT-03 |
| (RF03.3) Visitante que tenta comprar é levado a entrar ou criar conta e nenhum ingresso é criado. | UI-PURCHASE-01, UI-PURCHASE-02, API-PURCHASE-01 |
| (RF03.4; R06) Compra com número de cartão "123" ou com 15 dígitos é rejeitada com mensagem; nenhum ingresso é criado e as vagas disponíveis não mudam. | UI-PURCHASE-03, UI-PURCHASE-04, SVC-PURCHASE-06 |
| (RF03.5, RF03.9, RF03.10; R06, R09) Participante compra um evento com o cartão 4000000000000001: a resposta é imediata e "Meus ingressos" mostra o ingresso com o nome do evento, o status "pendente" e um código. | UI-PURCHASE-05, E2E-JOURNEY-01 |
| (RF03.7, RF03.8, RF03.10; R08, R09) Em até 5 segundos após a compra com o cartão 4000000000000001, recarregando "Meus ingressos", o ingresso aparece "confirmado". | WRK-PAYMENT-01, E2E-JOURNEY-01 |
| (RF03.5; R06) Compra com o cartão 4000000000000003 é respondida imediatamente como "pendente" e continua "pendente" por pelo menos 25 segundos. | UI-PURCHASE-06, WRK-PAYMENT-03 |
| (RF03.2, RF03.8; R05, R08) Num evento de lotação 1, compra com o cartão 4000000000000004 deixa 0 vagas disponíveis na vitrine enquanto pendente; após a recusa (até 40 segundos), o ingresso aparece "recusado" e a vitrine volta a mostrar 1 vaga disponível. | WRK-PAYMENT-04 |
| (RF03.7, RF03.8; R08) Compras com cartões de final 0002 e 0005 aparecem "recusado" em até 5 segundos. | WRK-PAYMENT-02, WRK-PAYMENT-05 |
| (RF03.6; R07) Num evento sem vaga disponível, a vitrine exibe "Ingressos esgotados" no lugar do botão de compra. | UI-SOLDOUT-01, UI-SOLDOUT-02 |
| (RF03.6; R07) Com a página do evento aberta, quando a última vaga é ocupada por outra compra, a tentativa de compra responde "Ingressos esgotados" e nenhum ingresso é criado. | UI-SOLDOUT-03, E2E-CONCURRENCY-01, SVC-PURCHASE-02, SVC-PURCHASE-08 |
| (RF03.9; R09) Os códigos de todos os ingressos criados são distintos entre si. | E2E-CODES-01 |
| (RF03.10; R09) "Meus ingressos" de um participante não mostra ingressos de outro participante. | UI-TICKETS-01, UI-TICKETS-02 |
| (RF03.7) O produto, subido no modo padrão sem nenhuma chave de pagamento, aceita compras e as conclui conforme a tabela do gateway. | WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03, WRK-PAYMENT-04, WRK-PAYMENT-05 |
| (UC02; EDGE F01→F03; EDGE F02→F03; R02, R06, R08, R09) Um visitante não vê na vitrine um evento em rascunho; após o organizador publicá-lo, o evento aparece. O visitante cria conta pela interface, compra o evento com o cartão 4000000000000001 e vê em "Meus ingressos" o ingresso com o evento, o status "pendente" e o código; em até 5 segundos, recarregando, "confirmado". | E2E-JOURNEY-01 |
| (EDGE F02→F03; R03, R05, R11) Num evento de lotação 2 com 2 vagas ocupadas por compras da vitrine, reduzir a lotação para 1 na página de gestão é rejeitado; aumentar para 3 é aceito e a vitrine passa a mostrar 1 vaga disponível. Um evento cancelado na página de gestão sai da vitrine e não aceita compra. | E2E-CAPACITY-01, E2E-CANCELLED-01, API-PURCHASE-02, SVC-PURCHASE-03 |

## Service

**Verification mode:** Invocar a função pública diretamente, no mesmo processo, contra o banco do produto; verificar o valor retornado e o efeito persistido sobre os eventos e ingressos (o consumidor externo desta interface é a API de parceiros, F04).

### Purchase

**Common given:** o banco está migrado e com a seed aplicada; as chamadas usam `purchaseTicket` com `channel: "api"` e um `buyerEmail` válido, salvo quando o item diz outra coisa.

#### `SVC-PURCHASE-01` — compra pelo canal de parceiros nasce pendente e ocupa a vaga
- given: (default), e `evt-a-publicado` existe
- when: chamar `purchaseTicket` com `eventId` de `evt-a-publicado`, `buyerEmail` "ana@example.com" e `cardNumber` "4000000000000001"
- then:
  - o resultado é `ok: true`, com o ingresso no status `pending`
  - o código do ingresso tem 8 caracteres, só letras maiúsculas e dígitos
  - o valor pago do ingresso é 10000 centavos
  - o ingresso não está ligado a nenhuma conta de participante
  - `availableSeats` de `evt-a-publicado`, lido em seguida, é 1

#### `SVC-PURCHASE-02` — 30 compras simultâneas numa lotação 5
- given: (default), e um `evt-novo` "Rajada" com lotação 5 e preço R$ 10,00
- when: disparar ao mesmo tempo 30 chamadas de `purchaseTicket` para esse evento, com `cardNumber` "4000000000000001" e um `buyerEmail` diferente em cada uma
- then:
  - exatamente 5 resultados são `ok: true`
  - exatamente 25 resultados são `ok: false` com `reason` `sold_out`
  - o evento tem exatamente 5 ingressos
  - `availableSeats` do evento, lido em seguida, é 0

#### `SVC-PURCHASE-03` — evento cancelado não aceita compra
- given: (default), e `evt-a-cancelado` existe
- when: chamar `purchaseTicket` com `eventId` de `evt-a-cancelado` e `cardNumber` "4000000000000001"
- then:
  - o resultado é `ok: false` com `reason` `event_not_available`
  - `evt-a-cancelado` continua sem ingressos

#### `SVC-PURCHASE-04` — evento em rascunho não aceita compra
- given: (default), e `evt-a-rascunho` existe
- when: chamar `purchaseTicket` com `eventId` de `evt-a-rascunho` e `cardNumber` "4000000000000001"
- then:
  - o resultado é `ok: false` com `reason` `event_not_available`
  - `evt-a-rascunho` continua sem ingressos

#### `SVC-PURCHASE-05` — evento inexistente não aceita compra
- given: (default)
- when: chamar `purchaseTicket` com `eventId` "evt_inexistente0000" e `cardNumber` "4000000000000001"
- then:
  - o resultado é `ok: false` com `reason` `event_not_available`
  - nenhum ingresso é criado

#### `SVC-PURCHASE-06` — cartão fora de 16 dígitos é recusado antes de reservar
- given: (default), e `evt-a-publicado` existe
- when: chamar `purchaseTicket` com `eventId` de `evt-a-publicado` e `cardNumber` "123"
- then:
  - o resultado é `ok: false` com `reason` `invalid_card`
  - `evt-a-publicado` continua sem ingressos
  - `availableSeats` de `evt-a-publicado` continua 2

#### `SVC-PURCHASE-07` — cartão inválido tem precedência sobre evento inexistente
- given: (default)
- when: chamar `purchaseTicket` com `eventId` "evt_inexistente0000" e `cardNumber` "400000000000001" (15 dígitos)
- then:
  - o resultado é `ok: false` com `reason` `invalid_card`

#### `SVC-PURCHASE-08` — evento sem vaga recusa por esgotado
- given: (default), e `evt-a-esgotado` existe
- when: chamar `purchaseTicket` com `eventId` de `evt-a-esgotado` e `cardNumber` "4000000000000001"
- then:
  - o resultado é `ok: false` com `reason` `sold_out`
  - `evt-a-esgotado` continua com exatamente 1 ingresso
  - `availableSeats` de `evt-a-esgotado` continua 0

### Seats

#### `SVC-SEATS-01` — vagas disponíveis seguem R05
- given: o banco está migrado e com a seed aplicada; `evt-a-ocupado`, `evt-a-esgotado` e `evt-a-cancelado` existem
- when: ler esses três eventos e calcular `availableSeats` de cada um
- then:
  - `evt-a-ocupado` tem 1 vaga disponível
  - `evt-a-esgotado` tem 0 vagas disponíveis
  - `evt-a-cancelado` tem 0 vagas disponíveis

## HTTP API

**Verification mode:** Enviar uma requisição HTTP ao serviço em execução, sem seguir redirects automaticamente; verificar status, headers e body, e o estado persistido pelas páginas obtidas em seguida.

### Browse showcase

#### `API-SHOWCASE-01` — vitrine responde sem login só com eventos publicados
- given: o produto está no ar com a seed aplicada; a requisição não envia cookie de sessão
- when: GET `$WEB/`
- then:
  - status 200
  - o body contém "Show da Ana", "Meetup Lotado", "Sessão Esgotada" e "Workshop do Bruno"
  - o body não contém "Ensaio da Ana"
  - o body não contém "Festa Suspensa"

### Event page

**Common given:** o produto está no ar com a seed aplicada; a requisição não envia cookie de sessão.

#### `API-EVENT-01` — página pública de um evento à venda
- given: (default), e `evt-a-publicado` existe
- when: GET `$WEB/eventos/<id de evt-a-publicado>`
- then:
  - status 200
  - o body contém "Show da Ana"
  - o body contém "Bar do Centro"
  - o body contém "R$ 100,00"
  - o body contém "2 vagas disponíveis"

#### `API-EVENT-02` — página de um rascunho não existe para o público
- given: (default), e `evt-a-rascunho` existe
- when: GET `$WEB/eventos/<id de evt-a-rascunho>`
- then:
  - status 404
  - o body contém "Evento não encontrado."
  - o body não contém "Ensaio da Ana"
  - o body não contém "Teatro Municipal"

#### `API-EVENT-03` — página de um evento cancelado não existe para o público
- given: (default), e `evt-a-cancelado` existe
- when: GET `$WEB/eventos/<id de evt-a-cancelado>`
- then:
  - status 404
  - o body contém "Evento não encontrado."
  - o body não contém "Festa Suspensa"

#### `API-EVENT-04` — id inexistente
- given: (default)
- when: GET `$WEB/eventos/evt_inexistente0000`
- then:
  - status 404
  - o body contém "Evento não encontrado."

### Purchase

**Common given:** o produto está no ar com a seed aplicada; `evt-a-publicado` existe.

#### `API-PURCHASE-01` — envio forçado sem sessão leva à entrada e não cria ingresso
- given: (default)
- when: envio forçado do formulário de compra de `evt-a-publicado`, sem cookie de sessão, com `cardNumber` "4000000000000001"
- then:
  - a resposta é um redirect cujo `Location` aponta para `/entrar?next=%2Feventos%2F<id de evt-a-publicado>`
  - a página `$WEB/eventos/<id de evt-a-publicado>`, obtida em seguida, contém "2 vagas disponíveis"

#### `API-PURCHASE-02` — envio forçado para um evento cancelado não cria ingresso
- given: (default), e `evt-a-cancelado` existe; a requisição envia o cookie `catraca_session` de `paula`
- when: envio forçado do formulário de compra de `evt-a-publicado`, com `eventId` trocado pelo id de `evt-a-cancelado` e `cardNumber` "4000000000000001"
- then:
  - a resposta contém "Este evento não está mais à venda."
  - a página `$WEB/meus-ingressos`, obtida em seguida com o cookie de `paula`, não contém "Festa Suspensa"
  - essa página contém "Você ainda não tem ingressos."

#### `API-PURCHASE-03` — envio forçado para um rascunho não cria ingresso
- given: (default), e `evt-a-rascunho` existe; a requisição envia o cookie `catraca_session` de `paula`
- when: envio forçado do formulário de compra de `evt-a-publicado`, com `eventId` trocado pelo id de `evt-a-rascunho` e `cardNumber` "4000000000000001"
- then:
  - a resposta contém "Este evento não está mais à venda."
  - a página `$WEB/meus-ingressos`, obtida em seguida com o cookie de `paula`, não contém "Ensaio da Ana"

#### `API-PURCHASE-04` — organizador não compra por envio forçado
- given: (default); a requisição envia o cookie `catraca_session` de `org-a`
- when: envio forçado do formulário de compra de `evt-a-publicado`, com `cardNumber` "4000000000000001"
- then:
  - a resposta contém "Compras são feitas por contas de participante."
  - a página `$WEB/eventos/<id de evt-a-publicado>`, obtida em seguida, contém "2 vagas disponíveis"

### My tickets

#### `API-TICKETS-01` — visitante é levado à entrada
- given: o produto está no ar; a requisição não envia cookie de sessão
- when: GET `$WEB/meus-ingressos`
- then:
  - status 307
  - header `Location` aponta para `/entrar?next=%2Fmeus-ingressos`

## UI

**Verification mode:** Renderizar a superfície no navegador, conduzi-la com entradas de usuário (cliques, digitação, navegação por endereço); verificar o estado observável da página (texto visível, campos, botões, navegação).

### Browse showcase

**Common given:** nenhuma conta está logada no navegador; o produto está no ar com a seed aplicada.

#### `UI-SHOWCASE-01` — cartão de um evento mostra os dados de R01 e as vagas
- given: (default), e `evt-a-publicado` existe
- when: abrir `$WEB/`
- then:
  - o cartão de "Show da Ana" mostra a data e hora de início no formato `dd/mm/aaaa 21:00`
  - o cartão de "Show da Ana" mostra o local "Bar do Centro"
  - o cartão de "Show da Ana" mostra o preço "R$ 100,00"
  - o cartão de "Show da Ana" mostra "2 vagas disponíveis"
  - o cartão de "Show da Ana" oferece "Comprar ingresso"

#### `UI-SHOWCASE-02` — ordem por data de início e só eventos à venda
- given: (default), e `evt-a-ocupado`, `evt-a-esgotado`, `evt-a-publicado` e `evt-b-publicado` existem
- when: abrir `$WEB/`
- then:
  - "Meetup Lotado" aparece antes de "Sessão Esgotada", que aparece antes de "Show da Ana", que aparece antes de "Workshop do Bruno"
  - o cartão de "Meetup Lotado" mostra "1 vaga disponível"
  - a página não contém "Ensaio da Ana"
  - a página não contém "Festa Suspensa"

### Purchase

**Common given:** o produto está no ar com a seed aplicada; `paula` está logada, salvo quando o item diz outra coisa.

#### `UI-PURCHASE-01` — visitante que tenta comprar é levado a entrar
- given: nenhuma conta está logada; a página `$WEB/eventos/<id de evt-a-publicado>` está aberta
- when: clicar em "Comprar ingresso"
- then:
  - a página navega para `/entrar?next=%2Feventos%2F<id de evt-a-publicado>`
  - o link "Criar conta" dessa página aponta para `/criar-conta?next=%2Feventos%2F<id de evt-a-publicado>`
  - ao voltar para a página do evento, ela mostra "2 vagas disponíveis"

#### `UI-PURCHASE-02` — depois de entrar, o visitante volta ao evento escolhido
- given: nenhuma conta está logada; a página `/entrar?next=%2Feventos%2F<id de evt-a-publicado>` está aberta, como depois de `UI-PURCHASE-01`
- when: entrar com as credenciais de `paula`
- then:
  - a página navega para `/eventos/<id de evt-a-publicado>`
  - a página mostra o campo "Número do cartão"
  - a página oferece o botão "Comprar ingresso"

#### `UI-PURCHASE-03` — cartão "123" é rejeitado sem criar ingresso
- given: (default), na página de `evt-a-publicado`
- when: digitar "123" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a página continua em `/eventos/<id de evt-a-publicado>`
  - o campo "Número do cartão" mostra "Informe um número de cartão com 16 dígitos."
  - a página mostra "2 vagas disponíveis"
  - `$WEB/meus-ingressos` mostra "Você ainda não tem ingressos."
- notes: o envio precisa chegar ao servidor (sem bloqueio de validação nativa do navegador)

#### `UI-PURCHASE-04` — cartão de 15 dígitos é rejeitado sem criar ingresso
- given: (default), na página de `evt-a-publicado`
- when: digitar "400000000000001" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a página continua em `/eventos/<id de evt-a-publicado>`
  - o campo "Número do cartão" mostra "Informe um número de cartão com 16 dígitos."
  - a página mostra "2 vagas disponíveis"
  - `$WEB/meus-ingressos` mostra "Você ainda não tem ingressos."

#### `UI-PURCHASE-05` — compra com o cartão 0001 responde na hora com o ingresso pendente
- given: (default), na página de `evt-a-publicado`
- when: digitar "4000000000000001" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a página navega para `/meus-ingressos` em menos de 2 segundos
  - a página mostra "Compra registrada. Recarregue a página para ver o status do pagamento."
  - a linha de "Show da Ana" mostra o status "pendente"
  - a linha de "Show da Ana" mostra um código de 8 caracteres, só letras maiúsculas e dígitos
  - a linha de "Show da Ana" mostra o valor pago "R$ 100,00"

#### `UI-PURCHASE-06` — compra com o cartão 0003 responde na hora como pendente
- given: (default), na página de `evt-a-publicado`
- when: digitar "4000000000000003" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a página navega para `/meus-ingressos` em menos de 2 segundos
  - a linha de "Show da Ana" mostra o status "pendente"
  - a linha de "Show da Ana" mostra um código de 8 caracteres

#### `UI-PURCHASE-07` — organizador não recebe o formulário de compra
- given: `org-a` está logada; `evt-b-publicado` existe
- when: abrir `$WEB/eventos/<id de evt-b-publicado>`
- then:
  - a página mostra "Workshop do Bruno"
  - a página mostra "Compras são feitas por contas de participante."
  - a página não mostra o campo "Número do cartão"

### Sold out

#### `UI-SOLDOUT-01` — vitrine mostra "Ingressos esgotados" no lugar do botão
- given: nenhuma conta está logada; `evt-a-esgotado` existe
- when: abrir `$WEB/`
- then:
  - o cartão de "Sessão Esgotada" mostra "0 vagas disponíveis"
  - o cartão de "Sessão Esgotada" mostra exatamente o texto "Ingressos esgotados"
  - o cartão de "Sessão Esgotada" não oferece "Comprar ingresso"

#### `UI-SOLDOUT-02` — página do evento sem vaga mostra "Ingressos esgotados" no lugar do botão
- given: `paula` está logada; `evt-a-esgotado` existe
- when: abrir `$WEB/eventos/<id de evt-a-esgotado>`
- then:
  - a página mostra "0 vagas disponíveis"
  - a página mostra exatamente o texto "Ingressos esgotados"
  - a página não oferece o botão "Comprar ingresso"
  - a página não mostra o campo "Número do cartão"

#### `UI-SOLDOUT-03` — última vaga ocupada com a página aberta
- given: um `evt-novo` "Última Vaga" com lotação 1 e preço R$ 30,00; `paula` está com a página desse evento aberta, mostrando "1 vaga disponível" e o campo "Número do cartão"; numa sessão separada, uma `participante-novo` já comprou a única vaga desse evento com o cartão "4000000000000003"
- when: na página de `paula`, sem recarregar, digitar "4000000000000001" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a página continua em `/eventos/<id do evento>`
  - a página mostra exatamente o texto "Ingressos esgotados"
  - `$WEB/meus-ingressos` de `paula` não contém o nome do evento
  - a página do evento, recarregada, mostra "0 vagas disponíveis"

### My tickets

#### `UI-TICKETS-01` — ingresso de outro participante não aparece
- given: uma `participante-novo` comprou, pela vitrine, um ingresso de um `evt-novo` "Do Novo" (lotação 2, R$ 30,00) com o cartão "4000000000000001" e anotou o código exibido; `paula` está logada
- when: abrir `$WEB/meus-ingressos` como `paula`
- then:
  - a página não contém o nome do evento "Do Novo…"
  - a página não contém o código anotado
  - a página mostra "Você ainda não tem ingressos."

#### `UI-TICKETS-02` — ingressos vendidos pelo canal de parceiros não aparecem
- given: `paula` está logada; `evt-a-ocupado` e `evt-a-esgotado` existem com os ingressos declarados
- when: abrir `$WEB/meus-ingressos`
- then:
  - a página não contém "Meetup Lotado"
  - a página não contém "Sessão Esgotada"
  - a página não contém "SEEDMTA2", "SEEDMTB3" nem "SEEDESG4"

#### `UI-TICKETS-03` — mudança de preço não altera o valor pago
- given: `paula` comprou pela vitrine um ingresso de um `evt-novo` "Preço Fixo" (lotação 2, R$ 30,00) com o cartão "4000000000000001"; depois, `org-a` mudou o preço desse evento para "45,00" na página de gestão
- when: abrir `$WEB/meus-ingressos` como `paula`
- then:
  - a linha de "Preço Fixo…" mostra o valor pago "R$ 30,00"
  - a linha de "Preço Fixo…" não mostra "R$ 45,00"
  - o cartão do evento em `$WEB/` mostra o preço "R$ 45,00"

#### `UI-TICKETS-04` — participante sem ingressos vê a lista vazia
- given: uma `participante-novo` acabou de criar a conta e está logada
- when: abrir `$WEB/meus-ingressos`
- then:
  - a página mostra o título "Meus ingressos"
  - a página mostra "Você ainda não tem ingressos."

## Worker

**Verification mode:** Disparar a compra pela interface, com o gateway no modo padrão; observar, recarregando "Meus ingressos" e a vitrine nos instantes indicados (contados a partir do clique em "Comprar ingresso"), o efeito da resposta assíncrona do gateway simulado.

### Payment resolution

**Common given:** `paula` está logada na página de um `evt-novo` "Pagamento" com lotação 2 e preço R$ 30,00, salvo quando o item diz outra lotação.

#### `WRK-PAYMENT-01` — cartão 0001 é confirmado em até 5 segundos
- given: (default)
- when: comprar com o cartão "4000000000000001"
- then:
  - recarregando `$WEB/meus-ingressos` em até 5 s, a linha de "Pagamento…" mostra o status "confirmado"
  - o código dessa linha é o mesmo exibido logo após a compra
  - o cartão do evento em `$WEB/` mostra "1 vaga disponível"

#### `WRK-PAYMENT-02` — cartão 0002 é recusado em até 5 segundos e libera a vaga
- given: (default)
- when: comprar com o cartão "4000000000000002"
- then:
  - recarregando `$WEB/meus-ingressos` em até 5 s, a linha de "Pagamento…" mostra o status "recusado"
  - depois disso, o cartão do evento em `$WEB/` mostra "2 vagas disponíveis"

#### `WRK-PAYMENT-03` — cartão 0003 continua pendente por 25 segundos e é confirmado depois
- given: (default)
- when: comprar com o cartão "4000000000000003"
- then:
  - recarregando `$WEB/meus-ingressos` 25 s após a compra, a linha de "Pagamento…" mostra o status "pendente"
  - recarregando 41 s após a compra, a linha mostra o status "confirmado"

#### `WRK-PAYMENT-04` — cartão 0004 numa lotação 1 esgota enquanto pendente e libera a vaga na recusa
- given: (default), mas o `evt-novo` "Pagamento" tem lotação 1
- when: comprar com o cartão "4000000000000004"
- then:
  - logo após a compra, o cartão do evento em `$WEB/` mostra "0 vagas disponíveis" e "Ingressos esgotados"
  - recarregando `$WEB/meus-ingressos` 25 s após a compra, a linha de "Pagamento…" mostra o status "pendente"
  - recarregando 41 s após a compra, a linha mostra o status "recusado"
  - depois disso, o cartão do evento em `$WEB/` mostra "1 vaga disponível"
  - depois disso, o cartão do evento em `$WEB/` oferece "Comprar ingresso"

#### `WRK-PAYMENT-05` — cartão de outro final (0005) é recusado em até 5 segundos
- given: (default)
- when: comprar com o cartão "4000000000000005"
- then:
  - recarregando `$WEB/meus-ingressos` em até 5 s, a linha de "Pagamento…" mostra o status "recusado"
  - depois disso, o cartão do evento em `$WEB/` mostra "2 vagas disponíveis"

#### `WRK-PAYMENT-06` — depois de uma recusa, nova compra é aceita
- given: (default), e `paula` já tem um ingresso "recusado" desse evento (cartão "4000000000000002", resolvido)
- when: comprar de novo o mesmo evento com o cartão "4000000000000001"
- then:
  - "Meus ingressos" passa a ter duas linhas de "Pagamento…"
  - uma delas mostra "recusado" e a outra "pendente"
  - os códigos das duas linhas são diferentes

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados; conduzi-lo pelo navegador como usuários reais fariam, inclusive com sessões simultâneas de contas diferentes; verificar o comportamento entre as camadas e o estado persistido após recarregar.

### Storefront journey

#### `E2E-JOURNEY-01` — rascunho fora da vitrine, publicação, cadastro e compra confirmada
- given: o produto está no ar com a seed aplicada, com o gateway no modo padrão; `org-a` está logada numa sessão; outra sessão do navegador não tem conta logada
- when: como `org-a`, criar o evento "Estreia" + sufixo único (local "Palco Novo", lotação 2, preço "100,00", início daqui a 30 dias às 20:00) sem publicar; como visitante, abrir `$WEB/`; como `org-a`, publicar o evento; como visitante, recarregar `$WEB/`, abrir o evento, clicar em "Comprar ingresso", seguir "Criar conta", cadastrar-se com nome, e-mail único e senha de 8 caracteres, comprar com o cartão "4000000000000001" e recarregar "Meus ingressos" 5 s depois da compra
- then:
  - antes da publicação, a vitrine não contém "Estreia…"
  - depois da publicação, a vitrine contém "Estreia…" com "2 vagas disponíveis"
  - depois do cadastro, a página é a do evento `/eventos/<id>`, com o campo "Número do cartão"
  - logo após a compra, "Meus ingressos" mostra "Estreia…" com o status "pendente" e um código de 8 caracteres
  - recarregando em até 5 s após a compra, a mesma linha mostra "confirmado"

### Capacity edits

#### `E2E-CAPACITY-01` — vagas ocupadas pela vitrine limitam a edição de lotação
- given: um `evt-novo` "Lotação Dupla" com lotação 2 e preço R$ 20,00; `paula` comprou pela vitrine dois ingressos desse evento com o cartão "4000000000000001" (2 vagas ocupadas); `org-a` está logada na página de gestão do evento
- when: trocar Lotação para "1" e clicar em "Salvar alterações"; depois trocar Lotação para "3" e clicar em "Salvar alterações"; depois abrir `$WEB/` como visitante
- then:
  - a lotação 1 é rejeitada com "A lotação não pode ficar menor que as vagas já ocupadas." no campo Lotação
  - a lotação 3 é aceita com "Alterações salvas."
  - o resumo da página de gestão, recarregada, mostra a lotação 3
  - o cartão de "Lotação Dupla…" na vitrine mostra "1 vaga disponível"

#### `E2E-CANCELLED-01` — evento cancelado na gestão sai da vitrine e não aceita compra
- given: um `evt-novo` "Cancelável" com lotação 2 e preço R$ 20,00; `paula` está com a página desse evento aberta, mostrando o campo "Número do cartão"; `org-a` está logada na página de gestão do evento, em outra sessão
- when: como `org-a`, clicar em "Cancelar evento" e "Confirmar cancelamento"; como visitante, abrir `$WEB/`; como `paula`, sem recarregar, digitar "4000000000000001" em "Número do cartão" e clicar em "Comprar ingresso"
- then:
  - a vitrine não contém "Cancelável…"
  - a página de `paula` mostra "Este evento não está mais à venda."
  - `$WEB/meus-ingressos` de `paula` não contém "Cancelável…"
  - a página do evento, recarregada, mostra "Evento não encontrado."

### Ticket codes

#### `E2E-CODES-01` — códigos de ingressos distintos
- given: o produto está no ar com a seed aplicada; `paula` está logada; `evt-a-publicado` e `evt-b-publicado` existem; os ingressos da seed têm os códigos `SEEDMTA2`, `SEEDMTB3` e `SEEDESG4`
- when: comprar pela vitrine um ingresso de `evt-a-publicado` com o cartão "4000000000000001", um de `evt-b-publicado` com "4000000000000002" e outro de `evt-b-publicado` com "4000000000000003", e abrir `$WEB/meus-ingressos`
- then:
  - a lista mostra três linhas
  - os três códigos exibidos são diferentes entre si
  - cada código tem 8 caracteres, só letras maiúsculas e dígitos
  - nenhum dos três códigos é `SEEDMTA2`, `SEEDMTB3` ou `SEEDESG4`

### Concurrent purchases

#### `E2E-CONCURRENCY-01` — compras simultâneas pela vitrine não passam da lotação
- given: um `evt-novo` "Disputa" com lotação 2 e preço R$ 10,00; quatro sessões independentes (`paula` e três `participante-novo`) estão com a página desse evento aberta, cada uma com "4000000000000003" digitado em "Número do cartão"
- when: clicar em "Comprar ingresso" nas quatro sessões ao mesmo tempo
- then:
  - exatamente duas sessões navegam para `/meus-ingressos` com uma linha de "Disputa…" no status "pendente"
  - exatamente duas sessões continuam na página do evento com o texto "Ingressos esgotados"
  - o cartão de "Disputa…" na vitrine mostra "0 vagas disponíveis"
