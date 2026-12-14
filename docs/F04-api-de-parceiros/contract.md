# Contract: API de parceiros

*Gerado pelo spec-writer. Edições manuais são sobrescritas na regeneração.*

## Prerequisites

Estas condições descrevem o ambiente em que os itens deste contrato
são exercitados. Produzi-las faz parte da entrega da feature, junto
com a própria implementação — um contrato cujos prerequisites ainda
não estão atendidos não está falhando, ainda está sendo construído.
Depois que a feature for entregue, qualquer condição ausente interrompe
a execução dos itens até ser restaurada.

**Runtime services:**
- o produto está no ar, levantado por `npm run up` (serviços `db` — Postgres 16 — e `app` — Next.js com a API de parceiros e o worker do gateway simulado no mesmo processo), com migrations e seed aplicadas e o health-check aprovado
- há um cliente HTTP capaz de enviar headers arbitrários, corpos arbitrários (inclusive JSON mal formado) e de disparar 30 requisições ao mesmo tempo (ex.: `curl` com `xargs -P 30`, como no passo 15 do Fluxo do avaliador)
- há um navegador Chromium disponível para os itens de `E2E`, capaz de manter mais de uma sessão independente ao mesmo tempo (contextos separados, cada um com o próprio cookie)
- para `E2E-SEEDKEY-01`, os comandos `npm run down` e `npm run up` podem ser executados no host, com o Docker acessível ao usuário que os roda
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `chave-seed` — chave de parceiro `catraca-partner-key-dev`, criada pela seed e documentada no README. Used by: API-AUTH-02, API-AUTH-05, API-LIST-01, API-LIST-02, API-LIST-03, API-LIST-04, API-LIST-05, API-PURCHASE-01, API-PURCHASE-02, API-PURCHASE-03, API-PURCHASE-04, API-PURCHASE-05, API-PURCHASE-06, API-PURCHASE-07, API-PURCHASE-08, API-PURCHASE-09, API-PURCHASE-10, API-PURCHASE-11, API-PURCHASE-12, API-PURCHASE-13, API-PURCHASE-14, API-PURCHASE-15, API-BURST-01, API-BURST-02, API-TICKET-01, API-TICKET-02, API-TICKET-03, API-TICKET-04, WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03, E2E-UNLINKED-01, E2E-CATALOG-01, E2E-SHARED-01, E2E-SHARED-02, E2E-SEEDKEY-01.
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: API-PURCHASE-14, E2E-CATALOG-01.
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed, sem nenhum ingresso. Used by: API-TICKET-02, E2E-UNLINKED-01, E2E-SHARED-01, E2E-SHARED-02.
- `participante-novo` — conta de participante criada pelo cadastro em `/criar-conta`, com nome, e-mail único por execução e senha de pelo menos 8 caracteres, sem nenhum ingresso. Used by: E2E-SHARED-02.
- `evt-a-rascunho` — evento de `org-a` em rascunho, id `evt_seedarascunho`, nome "Ensaio da Ana", lotação 2, preço R$ 100,00, nenhuma vaga ocupada. Used by: API-LIST-04, API-PURCHASE-11.
- `evt-a-publicado` — evento de `org-a` publicado, id `evt_seedapublicado`, nome "Show da Ana", local "Bar do Centro", início daqui a 30 dias às 21:00 (contados do dia da seed, fuso do app), lotação 2, preço R$ 100,00, nenhuma vaga ocupada e nenhum ingresso. Used by: API-AUTH-02, API-AUTH-05, API-LIST-02, API-LIST-05, API-PURCHASE-01, API-PURCHASE-02, API-PURCHASE-03, API-PURCHASE-04, API-PURCHASE-05, API-PURCHASE-06, API-PURCHASE-07, API-PURCHASE-08, API-TICKET-02, E2E-UNLINKED-01, E2E-SEEDKEY-01.
- `evt-a-cancelado` — evento de `org-a` cancelado, id `evt_seedacancelado`, nome "Festa Suspensa", lotação 5, preço R$ 30,00. Used by: API-LIST-04, API-PURCHASE-12.
- `evt-a-ocupado` — evento de `org-a` publicado, id `evt_seedaocupado`, nome "Meetup Lotado", lotação 3, preço R$ 20,00, com 2 ingressos confirmados vendidos pelo canal de parceiros, entre eles o ingresso de id `tkt_seedmeetup1` e código `SEEDMTA2`, sem check-in. Used by: API-AUTH-03, API-AUTH-06, API-LIST-03, API-TICKET-01, E2E-SEEDKEY-01.
- `evt-a-esgotado` — evento de `org-a` publicado, id `evt_seedaesgotado`, nome "Sessão Esgotada", lotação 1, preço R$ 40,00, com 1 ingresso confirmado que ocupa a única vaga. Used by: API-LIST-03, API-PURCHASE-13, API-PURCHASE-15.
- `evt-b-publicado` — evento de "Bruno Organizador" publicado, id `evt_seedbpublicado`, nome "Workshop do Bruno", início daqui a 40 dias às 10:00 (contados do dia da seed, fuso do app), lotação 10, preço R$ 50,00, nenhuma vaga ocupada. Used by: API-LIST-03, API-LIST-05, API-TICKET-03.
- `evt-novo` — evento de `org-a` criado especificamente para o item (pela página de gestão da área de organizador), com nome único por execução (o prefixo indicado no item seguido de um sufixo), início daqui a 30 dias às 20:00, a lotação e o preço indicados no item, publicado salvo quando o item diz outra coisa, sem nenhuma vaga ocupada no começo do item. Used by: API-PURCHASE-14, API-BURST-01, API-BURST-02, WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03, E2E-CATALOG-01, E2E-SHARED-01, E2E-SHARED-02.
- todo item parte dos eventos de exemplo exatamente no estado declarado acima, e não do estado deixado por outro item; os eventos de exemplo e seus ingressos voltam a esse estado a cada execução da seed

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT` e `$API` = `$WEB/api/partner`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o gateway roda no modo padrão: `GATEWAY_DELAY_SCALE` não está definida ou vale `1`; nenhuma chave, segredo ou variável de pagamento existe ou é necessária
- "com a chave da seed" significa enviar o header `X-Api-Key: catraca-partner-key-dev`; "com chave errada" significa enviar `X-Api-Key: chave-errada`; "sem chave" significa não enviar o header `X-Api-Key`
- toda compra é enviada com `Content-Type: application/json`; "corpo válido" é `{"buyerEmail":"ana@example.com","cardNumber":"<cartão do item>"}`, salvo quando o item dá outro corpo
- "body exatamente `X`" significa que o corpo da resposta, como bytes, é igual a `X` (sem espaços, quebras de linha ou campos extras); "chaves exatamente A, B, C" significa que o objeto JSON tem essas chaves e nenhuma outra
- os instantes "em até N s" e "N s após a compra" contam a partir do recebimento da resposta 202 da compra pela API (ou do clique em "Comprar ingresso", na vitrine)
- o fuso do app é `America/Sao_Paulo` (offset `-03:00`)
- a página de gestão de um evento fica em `/organizador/eventos/<id do evento>`, a página pública em `/eventos/<id do evento>` e a lista do participante em `/meus-ingressos`; a compra pela vitrine redireciona para `/meus-ingressos?compra=<id do ingresso>`
- o id de um `evt-novo` é obtido no endereço da página de gestão dele ou na listagem `GET $API/events`

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF04.1) Nas três rotas, sem o cabeçalho `X-Api-Key` e com uma chave errada, a resposta é 401 com `{"error":"unauthorized"}`. | API-AUTH-01, API-AUTH-02, API-AUTH-03, API-AUTH-04, API-AUTH-05, API-AUTH-06, API-AUTH-07 |
| (RF04.2; R02, R05) Com a chave da seed, `GET /api/partner/events` responde 200 com uma lista em que cada item tem exatamente `id`, `name`, `startsAt`, `priceCents` e `availableSeats`; um evento publicado de lotação 2 e R$ 100,00 aparece com `priceCents` 10000 e `availableSeats` 2; rascunhos e cancelados não aparecem. | API-LIST-01, API-LIST-02, API-LIST-03, API-LIST-04, API-LIST-05 |
| (RF04.3; R06) Compra válida responde 202 com `ticketId`, `code` e `status` `pending`, inclusive com o cartão 4000000000000003, sem esperar o gateway. | API-PURCHASE-01, API-PURCHASE-02 |
| (RF04.3) Compra com `"cardNumber":"123"`, com e-mail mal formado ou sem um dos campos responde 422 com `{"error":"invalid_request"}`; corpo inválido para evento inexistente também responde 422 (ordem de verificação). | API-PURCHASE-03, API-PURCHASE-04, API-PURCHASE-05, API-PURCHASE-06, API-PURCHASE-07, API-PURCHASE-08, API-PURCHASE-09, API-PURCHASE-15 |
| (RF04.3; R02) Compra para evento inexistente, em rascunho ou cancelado, com corpo válido, responde 404 com `{"error":"event_not_available"}`. | API-PURCHASE-10, API-PURCHASE-11, API-PURCHASE-12, API-PURCHASE-14 |
| (RF04.3; R07) Compra para evento publicado sem vaga, com corpo válido, responde 409 com `{"error":"sold_out"}`. | API-PURCHASE-13 |
| (RF04.4; R07) Em duas rodadas, cada uma num evento novo de lotação 5, 30 compras simultâneas pela API resultam em exatamente 5 respostas 202 e 25 respostas 409. | API-BURST-01, API-BURST-02, E2E-SHARED-02 |
| (RF04.5, RF04.6; R08) Com o cartão 4000000000000001, a consulta do ingresso mostra `confirmed` em até 5 segundos; com o cartão 4000000000000004, mostra `pending` antes de 30 segundos e `declined` depois de 40 segundos, e o `availableSeats` do evento volta a subir em 1. | WRK-PAYMENT-01, WRK-PAYMENT-02, WRK-PAYMENT-03 |
| (RF04.6; R09) `GET /api/partner/tickets/{ticketId}` responde 200 com exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn` (`false` para ingresso sem check-in); `ticketId` inexistente responde 404 com `{"error":"ticket_not_found"}`. | API-TICKET-01, API-TICKET-02, API-TICKET-03, API-TICKET-04 |
| (RF04.7) Uma compra pela API com o `buyerEmail` de um participante cadastrado não aparece em "Meus ingressos" desse participante. | E2E-UNLINKED-01 |
| (UC01; EDGE F02→F04; R02, R11) O organizador A cria um evento de lotação 2 e R$ 100,00 sem publicar: a listagem da API não o mostra. Após publicar, a listagem o mostra com `availableSeats` 2 e `priceCents` 10000. Após cancelar outro evento publicado de A, esse evento sai da listagem e uma compra para ele pela API responde 404 com `{"error":"event_not_available"}`. | E2E-CATALOG-01 |
| (EDGE F01→F04) A chave de parceiro criada pela seed autentica as três rotas da API (nenhuma responde 401); depois de derrubar e subir de novo, a mesma chave continua válida. | E2E-SEEDKEY-01 |
| (UC04; EDGE F03→F04; R05, R07, R08) Num evento de lotação 2: uma compra na vitrine com o cartão 4000000000000001 e uma compra pela API com o cartão 4000000000000004 deixam a listagem com `availableSeats` 0. Antes de 30 segundos, uma compra pela API responde 409 com `{"error":"sold_out"}` e a vitrine exibe "Ingressos esgotados" ao participante. Passados 45 segundos, o ingresso da API está `declined`, `availableSeats` volta a 1 e uma nova compra pela API com o cartão 4000000000000001 fica `confirmed` em até 5 segundos. | E2E-SHARED-01 |

## HTTP API

**Verification mode:** Enviar uma requisição HTTP a `$API` com os headers e o corpo indicados, sem seguir redirects; verificar status, `Content-Type`, body (byte a byte quando o item diz "exatamente") e o estado persistido pelas respostas de outras rotas da API obtidas em seguida com a chave da seed.

### Authenticate

**Common given:** o produto está no ar com a seed aplicada.

#### `API-AUTH-01` — listagem sem chave
- given: (default)
- when: GET `$API/events` sem chave
- then:
  - status 401
  - header `Content-Type` começa com `application/json`
  - body exatamente `{"error":"unauthorized"}`

#### `API-AUTH-02` — compra sem chave não cria ingresso
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` sem chave, com corpo válido e cartão "4000000000000001"
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`
  - `GET $API/events` com `chave-seed`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 2

#### `API-AUTH-03` — consulta sem chave
- given: (default), e o ingresso `tkt_seedmeetup1` de `evt-a-ocupado` existe
- when: GET `$API/tickets/tkt_seedmeetup1` sem chave
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`

#### `API-AUTH-04` — listagem com chave errada
- given: (default)
- when: GET `$API/events` com chave errada
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`

#### `API-AUTH-05` — compra com chave errada não cria ingresso
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com chave errada, corpo válido e cartão "4000000000000001"
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`
  - `GET $API/events` com `chave-seed`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 2

#### `API-AUTH-06` — consulta com chave errada
- given: (default), e o ingresso `tkt_seedmeetup1` de `evt-a-ocupado` existe
- when: GET `$API/tickets/tkt_seedmeetup1` com chave errada
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`

#### `API-AUTH-07` — a chave é verificada antes do corpo
- given: (default)
- when: POST `$API/events/evt_inexistente0000/purchases` sem chave, com o corpo `{"buyerEmail":"ana@example.com","cardNumber":"123"}`
- then:
  - status 401
  - body exatamente `{"error":"unauthorized"}`

### List events

**Common given:** o produto está no ar com a seed aplicada; a requisição usa `chave-seed`.

#### `API-LIST-01` — forma da listagem
- given: (default)
- when: GET `$API/events` com a chave da seed
- then:
  - status 200
  - header `Content-Type` começa com `application/json`
  - o body é um array JSON
  - cada elemento tem chaves exatamente `id`, `name`, `startsAt`, `priceCents` e `availableSeats`
  - em cada elemento, `id`, `name` e `startsAt` são strings, e `priceCents` e `availableSeats` são números inteiros

#### `API-LIST-02` — evento publicado de lotação 2 e R$ 100,00
- given: (default), e `evt-a-publicado` existe
- when: GET `$API/events` com a chave da seed
- then:
  - a lista contém o elemento de `id` `evt_seedapublicado`
  - esse elemento tem `name` "Show da Ana"
  - esse elemento tem `priceCents` 10000
  - esse elemento tem `availableSeats` 2

#### `API-LIST-03` — vagas disponíveis seguem R05
- given: (default), e `evt-a-ocupado`, `evt-a-esgotado` e `evt-b-publicado` existem
- when: GET `$API/events` com a chave da seed
- then:
  - `evt_seedaocupado` aparece com `availableSeats` 1 e `priceCents` 2000
  - `evt_seedaesgotado` aparece com `availableSeats` 0
  - `evt_seedbpublicado` aparece com `availableSeats` 10 e `priceCents` 5000

#### `API-LIST-04` — rascunho e cancelado não aparecem
- given: (default), e `evt-a-rascunho` e `evt-a-cancelado` existem
- when: GET `$API/events` com a chave da seed
- then:
  - nenhum elemento tem `id` `evt_seedarascunho`
  - nenhum elemento tem `id` `evt_seedacancelado`
  - nenhum elemento tem `name` "Ensaio da Ana" ou "Festa Suspensa"

#### `API-LIST-05` — `startsAt` em ISO 8601 com o offset do fuso
- given: (default), e `evt-a-publicado` e `evt-b-publicado` existem
- when: GET `$API/events` com a chave da seed
- then:
  - o `startsAt` de `evt_seedapublicado` é `<AAAA-MM-DD>T21:00:00-03:00`, com a data de 30 dias depois do dia da seed
  - o `startsAt` de `evt_seedbpublicado` é `<AAAA-MM-DD>T10:00:00-03:00`, com a data de 40 dias depois do dia da seed

### Purchase

**Common given:** o produto está no ar com a seed aplicada; a requisição usa `chave-seed` e `Content-Type: application/json`.

#### `API-PURCHASE-01` — compra válida nasce pendente e ocupa a vaga
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 202
  - o body tem chaves exatamente `ticketId`, `code` e `status`
  - `ticketId` é uma string não vazia e `status` é `"pending"`
  - `code` tem 8 caracteres, só letras maiúsculas e dígitos
  - `GET $API/events`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 1

#### `API-PURCHASE-02` — cartão de resposta lenta é respondido na hora
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com corpo válido e cartão "4000000000000003"
- then:
  - a resposta chega em menos de 2 segundos
  - status 202 com `status` `"pending"`
  - `GET $API/tickets/<ticketId da resposta>`, em seguida, mostra `status` `"pending"`

#### `API-PURCHASE-03` — cartão "123" é recusado sem ocupar vaga
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"buyerEmail":"ana@example.com","cardNumber":"123"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`
  - `GET $API/events`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 2

#### `API-PURCHASE-04` — cartão de 15 dígitos é recusado
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"buyerEmail":"ana@example.com","cardNumber":"400000000000001"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`

#### `API-PURCHASE-05` — e-mail mal formado é recusado sem ocupar vaga
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"buyerEmail":"ana-example.com","cardNumber":"4000000000000001"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`
  - `GET $API/events`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 2

#### `API-PURCHASE-06` — sem `buyerEmail`
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"cardNumber":"4000000000000001"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`

#### `API-PURCHASE-07` — sem `cardNumber`
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"buyerEmail":"ana@example.com"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`

#### `API-PURCHASE-08` — corpo que não é JSON válido
- given: (default), e `evt-a-publicado` existe
- when: POST `$API/events/evt_seedapublicado/purchases` com o corpo `{"buyerEmail":` (JSON mal formado)
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`
  - `GET $API/events`, em seguida, mostra `evt_seedapublicado` com `availableSeats` 2

#### `API-PURCHASE-09` — corpo inválido tem precedência sobre evento inexistente
- given: (default)
- when: POST `$API/events/evt_inexistente0000/purchases` com o corpo `{"buyerEmail":"ana@example.com","cardNumber":"123"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`

#### `API-PURCHASE-10` — evento inexistente
- given: (default)
- when: POST `$API/events/evt_inexistente0000/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 404
  - body exatamente `{"error":"event_not_available"}`

#### `API-PURCHASE-11` — evento em rascunho
- given: (default), e `evt-a-rascunho` existe
- when: POST `$API/events/evt_seedarascunho/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 404
  - body exatamente `{"error":"event_not_available"}`
  - `GET $API/events`, em seguida, continua sem `evt_seedarascunho`

#### `API-PURCHASE-12` — evento cancelado
- given: (default), e `evt-a-cancelado` existe
- when: POST `$API/events/evt_seedacancelado/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 404
  - body exatamente `{"error":"event_not_available"}`

#### `API-PURCHASE-13` — evento publicado sem vaga
- given: (default), e `evt-a-esgotado` existe
- when: POST `$API/events/evt_seedaesgotado/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 409
  - body exatamente `{"error":"sold_out"}`
  - `GET $API/events`, em seguida, mostra `evt_seedaesgotado` com `availableSeats` 0

#### `API-PURCHASE-14` — evento cancelado que estava cheio responde como indisponível
- given: (default); um `evt-novo` "Cheio Cancelado" com lotação 1 e preço R$ 10,00 teve a única vaga ocupada por uma compra pela API com o cartão "4000000000000003" e, em seguida, foi cancelado por `org-a` na página de gestão
- when: POST `$API/events/<id do evento>/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - status 404
  - body exatamente `{"error":"event_not_available"}`

#### `API-PURCHASE-15` — corpo inválido tem precedência sobre evento sem vaga
- given: (default), e `evt-a-esgotado` existe
- when: POST `$API/events/evt_seedaesgotado/purchases` com o corpo `{"buyerEmail":"ana@example.com","cardNumber":"123"}`
- then:
  - status 422
  - body exatamente `{"error":"invalid_request"}`

### Concurrent purchases

**Common given:** o produto está no ar com a seed aplicada; as requisições usam `chave-seed`, `Content-Type: application/json` e o cartão "4000000000000001", cada uma com um `buyerEmail` diferente (`carga<n>@example.com`, n de 1 a 30).

#### `API-BURST-01` — rajada de 30 compras numa lotação 5, primeira rodada
- given: (default), e um `evt-novo` "Rajada 1" com lotação 5 e preço R$ 10,00
- when: disparar ao mesmo tempo 30 POST `$API/events/<id do evento>/purchases`
- then:
  - exatamente 5 respostas têm status 202
  - exatamente 25 respostas têm status 409, cada uma com body exatamente `{"error":"sold_out"}`
  - os 5 `ticketId` das respostas 202 são diferentes entre si, e os 5 `code` também
  - `GET $API/events`, em seguida, mostra o evento com `availableSeats` 0

#### `API-BURST-02` — rajada de 30 compras numa lotação 5, segunda rodada com evento novo
- given: (default), `API-BURST-01` já rodou, e um outro `evt-novo` "Rajada 2" com lotação 5 e preço R$ 10,00
- when: disparar ao mesmo tempo 30 POST `$API/events/<id do evento novo>/purchases`
- then:
  - exatamente 5 respostas têm status 202
  - exatamente 25 respostas têm status 409, cada uma com body exatamente `{"error":"sold_out"}`
  - `GET $API/events`, em seguida, mostra o evento novo com `availableSeats` 0

### Ticket lookup

**Common given:** o produto está no ar com a seed aplicada; a requisição usa `chave-seed`.

#### `API-TICKET-01` — ingresso da seed
- given: (default), e o ingresso `tkt_seedmeetup1` de `evt-a-ocupado` existe
- when: GET `$API/tickets/tkt_seedmeetup1` com a chave da seed
- then:
  - status 200
  - header `Content-Type` começa com `application/json`
  - o body é, chave a chave, `{"ticketId":"tkt_seedmeetup1","code":"SEEDMTA2","eventId":"evt_seedaocupado","status":"confirmed","checkedIn":false}`, sem nenhuma outra chave
  - `checkedIn` é o booleano `false`, não uma string

#### `API-TICKET-02` — ingresso comprado na vitrine
- given: (default); `paula` comprou pela vitrine um ingresso de `evt-a-publicado` com o cartão "4000000000000003"; o id do ingresso foi lido no endereço `/meus-ingressos?compra=<id>` e o código, na linha de "Show da Ana" em "Meus ingressos"
- when: GET `$API/tickets/<id do ingresso>` com a chave da seed
- then:
  - status 200
  - o body tem chaves exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn`
  - `ticketId` é o id lido e `code` é o código exibido em "Meus ingressos"
  - `eventId` é `"evt_seedapublicado"` e `status` é `"pending"`
  - `checkedIn` é `false`

#### `API-TICKET-03` — ingresso comprado pela API, logo após a compra
- given: (default); uma compra pela API de `evt-b-publicado` com corpo válido e cartão "4000000000000003" respondeu 202 com um `ticketId` e um `code`
- when: GET `$API/tickets/<ticketId>` com a chave da seed
- then:
  - status 200
  - `code` é o mesmo da resposta da compra
  - `eventId` é `"evt_seedbpublicado"`
  - `status` é `"pending"`
  - `checkedIn` é `false`

#### `API-TICKET-04` — ingresso inexistente
- given: (default)
- when: GET `$API/tickets/tkt_inexistente0000` com a chave da seed
- then:
  - status 404
  - body exatamente `{"error":"ticket_not_found"}`

## Worker

**Verification mode:** Disparar a compra pela API com o gateway no modo padrão; observar, pela consulta do ingresso e pela listagem de eventos, nos instantes indicados (contados a partir da resposta 202), o efeito da resposta assíncrona do gateway simulado.

### Payment resolution

**Common given:** o produto está no ar com a seed aplicada; as requisições usam `chave-seed`; existe um `evt-novo` "Pagamento API" com lotação 2 e preço R$ 30,00, salvo quando o item diz outra lotação; a compra é um POST `$API/events/<id do evento>/purchases` com corpo válido.

#### `WRK-PAYMENT-01` — cartão 0001 é confirmado em até 5 segundos
- given: (default)
- when: comprar com o cartão "4000000000000001"
- then:
  - consultando `$API/tickets/<ticketId>` em até 5 s, `status` é `"confirmed"`
  - `checkedIn` continua `false`
  - `GET $API/events` mostra o evento com `availableSeats` 1

#### `WRK-PAYMENT-02` — cartão 0004 fica pendente e, recusado, libera a vaga
- given: (default), mas o `evt-novo` "Pagamento API" tem lotação 1
- when: comprar com o cartão "4000000000000004"
- then:
  - logo após a compra, `GET $API/events` mostra o evento com `availableSeats` 0
  - consultando `$API/tickets/<ticketId>` 25 s após a compra, `status` é `"pending"`
  - consultando 41 s após a compra, `status` é `"declined"`
  - depois disso, `GET $API/events` mostra o evento com `availableSeats` 1

#### `WRK-PAYMENT-03` — cartão 0002 é recusado em até 5 segundos e libera a vaga
- given: (default)
- when: comprar com o cartão "4000000000000002"
- then:
  - consultando `$API/tickets/<ticketId>` em até 5 s, `status` é `"declined"`
  - depois disso, `GET $API/events` mostra o evento com `availableSeats` 2

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados; conduzi-lo pela API (cliente HTTP) e pelo navegador como parceiros, organizadores e participantes reais fariam, inclusive com sessões simultâneas; verificar o comportamento entre as camadas e o estado persistido após recarregar.

### Unlinked purchases

#### `E2E-UNLINKED-01` — compra pela API com o e-mail de um participante não aparece em "Meus ingressos"
- given: o produto está no ar com a seed aplicada; `evt-a-publicado` existe; `paula` não tem ingressos
- when: comprar pela API, com `chave-seed`, um ingresso de `evt-a-publicado` com o corpo `{"buyerEmail":"participante@catraca.local","cardNumber":"4000000000000001"}`; depois entrar no navegador como `paula` e abrir `$WEB/meus-ingressos` 6 s após a compra
- then:
  - a compra responde 202 com um `code`
  - "Meus ingressos" de `paula` mostra "Você ainda não tem ingressos."
  - "Meus ingressos" de `paula` não contém "Show da Ana"
  - "Meus ingressos" de `paula` não contém o `code` da compra
  - `GET $API/tickets/<ticketId>` com `chave-seed` responde 200 com `status` `"confirmed"`

### Partner catalog

#### `E2E-CATALOG-01` — rascunho fora da listagem, publicação e cancelamento
- given: o produto está no ar com a seed aplicada; `org-a` está logada no navegador; existe um `evt-novo` "Encerrado" publicado com lotação 2 e preço R$ 20,00, que aparece em `GET $API/events`
- when: como `org-a`, criar na área de organizador o evento "Catálogo" + sufixo único (lotação 2, preço "100,00", início daqui a 30 dias às 20:00) sem publicar; consultar `GET $API/events` com `chave-seed`; publicar "Catálogo…" na página de gestão; consultar `GET $API/events`; cancelar "Encerrado…" na página de gestão, com a confirmação; consultar `GET $API/events`; enviar POST `$API/events/<id de "Encerrado…">/purchases` com corpo válido e cartão "4000000000000001"
- then:
  - antes da publicação, a listagem não contém o id de "Catálogo…"
  - depois da publicação, a listagem contém o id de "Catálogo…" com `priceCents` 10000 e `availableSeats` 2
  - depois do cancelamento, a listagem não contém o id de "Encerrado…"
  - a compra para "Encerrado…" responde 404 com body exatamente `{"error":"event_not_available"}`

### Shared capacity

#### `E2E-SHARED-01` — vitrine e API dividem as duas últimas vagas, e a recusa devolve a vaga
- given: o produto está no ar com a seed aplicada, com o gateway no modo padrão; um `evt-novo` "Últimas Vagas" com lotação 2 e preço R$ 30,00; `paula` está logada no navegador
- when: `paula` compra o evento pela vitrine com o cartão "4000000000000001"; logo depois, uma compra pela API com `chave-seed` e o corpo `{"buyerEmail":"t2@example.com","cardNumber":"4000000000000004"}` responde 202 (T2); antes de 30 s de T2, uma compra pela API com o cartão "4000000000000001" é enviada e `paula` recarrega a página do evento; 45 s após T2, T2 é consultado e uma nova compra pela API com o cartão "4000000000000001" (T3) é enviada; T3 é consultado em até 5 s
- then:
  - depois de T2, `GET $API/events` mostra o evento com `availableSeats` 0
  - a compra pela API antes de 30 s responde 409 com body exatamente `{"error":"sold_out"}`
  - a página do evento recarregada por `paula` mostra exatamente o texto "Ingressos esgotados"
  - 45 s após T2, a consulta de T2 mostra `status` `"declined"`
  - nesse momento, `GET $API/events` mostra o evento com `availableSeats` 1
  - T3 responde 202 e, em até 5 s, a consulta de T3 mostra `status` `"confirmed"`
- notes: seis observações porque o critério UC04 é uma única linha do tempo; cada bullet corresponde a um instante dela

#### `E2E-SHARED-02` — compras simultâneas pela vitrine e pela API não passam da lotação
- given: o produto está no ar com a seed aplicada; um `evt-novo` "Disputa Mista" com lotação 2 e preço R$ 10,00; duas sessões independentes do navegador (`paula` e uma `participante-novo`) estão com a página desse evento aberta, cada uma com "4000000000000003" digitado em "Número do cartão"; três requisições de compra pela API com `chave-seed` e o cartão "4000000000000003" estão prontas, cada uma com um `buyerEmail` diferente
- when: clicar em "Comprar ingresso" nas duas sessões e disparar as três requisições pela API, tudo ao mesmo tempo
- then:
  - o total de compras aceitas (sessões que navegam para `/meus-ingressos` mais respostas 202 da API) é exatamente 2
  - toda sessão não aceita continua na página do evento com o texto "Ingressos esgotados"
  - toda resposta da API não aceita tem status 409 com body exatamente `{"error":"sold_out"}`
  - `GET $API/events`, em seguida, mostra o evento com `availableSeats` 0

### Seed key

#### `E2E-SEEDKEY-01` — a chave da seed autentica as três rotas e sobrevive a derrubar e subir
- given: o produto foi levantado com `npm run up`; com `chave-seed`, `GET $API/events`, `GET $API/tickets/tkt_seedmeetup1` e um POST `$API/events/evt_seedapublicado/purchases` com corpo válido e cartão "4000000000000001" responderam, respectivamente, 200, 200 e 202
- when: executar `npm run down`, depois `npm run up`, e repetir as três requisições com a mesma `chave-seed`
- then:
  - `GET $API/events` responde 200 e contém `evt_seedapublicado`
  - `GET $API/tickets/tkt_seedmeetup1` responde 200
  - o POST de compra para `evt_seedapublicado` responde 202
  - nenhuma das três respostas tem status 401
