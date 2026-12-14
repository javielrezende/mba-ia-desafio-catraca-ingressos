# Contract: Painel do evento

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
- há um navegador Chromium disponível para os itens de `UI` e `E2E`, capaz de manter mais de uma sessão independente ao mesmo tempo (contextos separados, cada um com o próprio cookie)
- há um cliente HTTP capaz de enviar requisições sem seguir redirects automaticamente e de disparar 30 requisições em paralelo, para os itens de `HTTP API` e para as compras pela API de parceiros dos itens de `UI` e `E2E`
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: API-ACCESS-01, UI-PANEL-01, UI-PANEL-02, UI-PANEL-03, UI-PANEL-04, UI-PANEL-05, UI-PANEL-06, UI-PANEL-07, UI-PANEL-08, UI-PANEL-09, UI-PANEL-10, UI-PANEL-11, UI-PANEL-12, UI-ACCESS-01, UI-ACCESS-02, UI-ACCESS-03, E2E-PRICE-01, E2E-PARTNER-01, E2E-CANCEL-01, E2E-BURST-01, E2E-BURST-02.
- `org-b` — conta de organizador "Bruno Organizador", e-mail `organizador.b@catraca.local`, senha `catraca-org-b`, criada pela seed. Used by: API-ACCESS-02, UI-ACCESS-01.
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed. Used by: API-ACCESS-03, UI-PANEL-05, UI-PANEL-06, UI-PANEL-07, UI-PANEL-08, UI-PANEL-09, UI-PANEL-10, UI-PANEL-12, UI-ACCESS-02, E2E-PRICE-01.
- `chave-parceiro` — chave de parceiro `catraca-partner-key-dev`, criada pela seed, aceita no header `X-Api-Key` das três rotas da API de parceiros. Used by: UI-PANEL-07, UI-PANEL-11, UI-PANEL-12, E2E-PRICE-01, E2E-PARTNER-01, E2E-CANCEL-01, E2E-BURST-01, E2E-BURST-02.
- `evt-a-ocupado` — evento de `org-a` publicado: nome "Meetup Lotado" (id `evt_seedaocupado`), local "Coworking Central", lotação 3, preço R$ 20,00, com exatamente 2 ingressos `confirmed` vendidos pelo canal de parceiros, de códigos `SEEDMTA2` e `SEEDMTB3`, valor pago R$ 20,00 cada, ambos sem check-in, e nenhum outro ingresso. Used by: API-ACCESS-01, API-ACCESS-02, API-ACCESS-03, API-ACCESS-04, UI-PANEL-01, UI-PANEL-02, UI-ACCESS-01, UI-ACCESS-02, UI-ACCESS-03.
- `evt-a-cancelado` — evento de `org-a` cancelado: nome "Festa Suspensa" (id `evt_seedacancelado`), local "Clube da Esquina", lotação 5, preço R$ 30,00, sem ingressos. Used by: UI-PANEL-03.
- `evt-novo` — evento de `org-a` criado pela área de organizador especificamente para o item, com nome único por execução (o prefixo indicado no item seguido de um sufixo), início daqui a 30 dias às 20:00, a lotação e o preço indicados no item, publicado pela página de gestão salvo quando o item diz que fica em rascunho, sem ingressos no começo do item. Used by: UI-PANEL-04, UI-PANEL-05, UI-PANEL-06, UI-PANEL-07, UI-PANEL-08, UI-PANEL-09, UI-PANEL-10, UI-PANEL-11, UI-PANEL-12, E2E-PRICE-01, E2E-PARTNER-01, E2E-CANCEL-01, E2E-BURST-01, E2E-BURST-02.
- todo item parte dos eventos de exemplo e dos ingressos da seed exatamente no estado declarado acima, e não do estado deixado por outro item; cada execução da seed devolve esses eventos e ingressos a esse estado, inclusive sem check-in

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT` e `$API` = `$WEB/api/partner`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o gateway roda no modo padrão: `GATEWAY_DELAY_SCALE` não está definida ou vale `1`; nenhuma chave de pagamento existe ou é necessária. Cartão final `0001` confirma em até 5 s; `0002` recusa em até 5 s; `0003` confirma só depois de 30 s; `0004` recusa só depois de 30 s
- o cookie de sessão se chama `catraca_session`; um cookie válido de uma conta é obtido entrando com as credenciais dela em `/entrar`
- a página de gestão de um evento fica em `/organizador/eventos/<id do evento>`; a vitrine em `/`, a página pública de um evento em `/eventos/<id do evento>` e a lista do participante em `/meus-ingressos`
- uma "compra da vitrine" é feita por `paula` logada, na página pública do evento, preenchendo "Número do cartão" e clicando em "Comprar ingresso"; uma "compra pela API" é `POST $API/events/<id do evento>/purchases` com o header `X-Api-Key` de `chave-parceiro` e o corpo `{"buyerEmail":"<e-mail>","cardNumber":"<16 dígitos>"}`, cujo status é lido em `GET $API/tickets/<ticketId>`
- um ingresso "confirmado", "pendente" ou "recusado" é aquele cujo status atual é esse em "Meus ingressos" de quem o comprou (vitrine) ou em `GET $API/tickets/<ticketId>` (API); os instantes "antes de N s" e "após N s" contam a partir da compra indicada
- o check-in é feito pelo organizador dono na seção "Check-in" da página de gestão, com o campo "Código do ingresso" e o botão "Fazer check-in"; um ingresso "com check-in" é aquele cujo check-in mostrou "Entrada liberada"
- a edição do evento é feita na seção "Editar evento" da página de gestão, nos campos "Lotação" e "Preço (R$)", com o botão "Salvar alterações"
- o cancelamento é feito na seção "Ações" da página de gestão, pelo link "Cancelar evento" seguido da confirmação
- a página de gestão do organizador dono tem uma seção com o título "Painel" (região acessível de nome "Painel") com seis números, cada um associado ao seu rótulo: "Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita" e "Estornados"
- "o painel mostra <Rótulo> X" significa que o valor associado a esse rótulo dentro da região "Painel" é exatamente o texto X, sem texto adicional; a Receita é comparada byte a byte no formato "R$ 350,00" (com espaço comum entre "R$" e o número, vírgula decimal e duas casas)

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF07.1, RF07.8; R04, R12, R13) A página de gestão mostra ao organizador dono os seis números com os rótulos Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados; organizador B, participante e visitante não veem nenhum deles. | API-ACCESS-01, API-ACCESS-02, API-ACCESS-03, API-ACCESS-04, UI-PANEL-01, UI-PANEL-02, UI-PANEL-03, UI-PANEL-04, UI-PANEL-10, UI-PANEL-12, UI-ACCESS-01, UI-ACCESS-02, UI-ACCESS-03 |
| (RF07.2, RF07.4; R12) Com 2 ingressos confirmados, um deles com check-in, o painel mostra Confirmados 2 e Check-ins 1. | UI-PANEL-05, UI-PANEL-09 |
| (RF07.3, RF07.5; R05, R12) Com 1 ingresso pendente (cartão 4000000000000003) num evento de lotação 3 e 1 confirmado, o painel mostra Pendentes 1 e Vagas disponíveis 1. | UI-PANEL-06, UI-PANEL-03, UI-PANEL-04 |
| (RF07.6; R12) Ingressos recusados e pendentes não somam na Receita; num evento de R$ 20,00 com 1 confirmado, 1 pendente e 1 recusado, a Receita é "R$ 20,00". | UI-PANEL-07, UI-PANEL-11 |
| (RF07.6, RF07.7; R11, R12) Depois do cancelamento de um evento de R$ 50,00 com 1 confirmado, o painel mostra Estornados 1, Confirmados 0 e Receita "R$ 0,00". | UI-PANEL-08, UI-PANEL-09 |
| (UC05; EDGE F02→F07; EDGE F03→F07; EDGE F04→F07; RF02.9, RF03.11; R03, R12) Num evento de lotação 2 e R$ 100,00 com 2 ingressos confirmados (um da vitrine e um da API), reduzir a lotação para 1 é rejeitado; mudar o preço para R$ 150,00 e a lotação para 3 é aceito. Uma nova compra pela API com o cartão 4000000000000001 é confirmada. O painel mostra Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 350,00" e Estornados 0. | E2E-PRICE-01 |
| (UC03; EDGE F04→F07; EDGE F05→F07; R05, R10, R11, R12) Um ingresso comprado pela API e confirmado resulta em "Entrada liberada" no check-in, a consulta pela API passa a mostrar `checkedIn` `true` e o painel passa a mostrar Check-ins 1; um ingresso pendente da API conta em Pendentes no painel e reduz as Vagas disponíveis; após o cancelamento do evento, a consulta pela API mostra `refunded` para o confirmado e `cancelled` para o pendente. | E2E-PARTNER-01 |
| (UC08; EDGE F06→F07; R10, R11, R12) O organizador A cria e publica um evento de lotação 5 e R$ 50,00; pela API, compra com o cartão 4000000000000003 (T5) e logo depois com o cartão 4000000000000001 (T6). Com T6 `confirmed` e antes de 30 segundos da compra de T5, A cancela o evento. O evento sai da vitrine e da listagem da API e uma compra para ele responde 404 com `{"error":"event_not_available"}`. Em até 10 segundos, T6 está `refunded` e T5 está `cancelled`; a página de gestão não permite editar. Passados 45 segundos da compra de T5, T5 continua `cancelled`. O código de T6 no check-in resulta em "Evento cancelado" (ou a mensagem aparece no lugar do campo). O painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 0,00" e Estornados 1. | E2E-CANCEL-01 |
| (UC09; EDGE F04→F07; R07, R12) O organizador A cria e publica um evento de lotação 5 e R$ 10,00 e dispara 30 compras simultâneas pela API com o cartão 4000000000000001: exatamente 5 respostas 202 e 25 respostas 409. Em até 10 segundos, o painel mostra Confirmados 5 e Vagas disponíveis 0. O resultado se repete com um evento novo. | E2E-BURST-01, E2E-BURST-02 |

## HTTP API

**Verification mode:** Enviar uma requisição HTTP ao serviço em execução, sem seguir redirects automaticamente; verificar status, headers e body.

### Panel access

**Common given:** o produto está no ar com a seed aplicada; `evt-a-ocupado` existe no estado declarado.

#### `API-ACCESS-01` — dono recebe a página de gestão com o painel
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 200
  - o body contém os seis rótulos "Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita" e "Estornados"
  - o body contém "R$ 40,00"

#### `API-ACCESS-02` — outro organizador recebe 404 sem o painel
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-b`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 404
  - o body contém "Evento não encontrado."
  - o body não contém nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"
  - o body não contém "R$ 40,00"
  - o body não contém "Meetup Lotado"

#### `API-ACCESS-03` — participante recebe 403 sem o painel
- given: (default), e a requisição envia um cookie `catraca_session` válido de `paula`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 403
  - o body não contém nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"
  - o body não contém "R$ 40,00"
  - o body não contém "Meetup Lotado"

#### `API-ACCESS-04` — visitante é levado à entrada sem o painel
- given: (default), e a requisição não envia cookie de sessão
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 307
  - o header `Location` aponta para `/entrar?next=%2Forganizador%2Feventos%2F<id de evt-a-ocupado>`
  - o body não contém nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"

## UI

**Verification mode:** Renderizar a superfície no navegador, conduzi-la com entradas de usuário (cliques, digitação, navegação por endereço, recarga); verificar o estado observável da página (texto visível, regiões, rótulos e valores, navegação).

### Panel numbers

**Common given:** o produto está no ar com a seed aplicada, com o gateway no modo padrão; `org-a` está logada numa sessão do navegador.

#### `UI-PANEL-01` — seis rótulos na ordem do PRD
- given: (default)
- when: abrir a página de gestão de `evt-a-ocupado`
- then:
  - existe uma região de nome "Painel" com o título visível "Painel"
  - a região mostra exatamente seis rótulos, nesta ordem: "Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita", "Estornados"
  - cada rótulo tem um valor associado visível

#### `UI-PANEL-02` — números do evento de exemplo com dois confirmados da API
- given: (default), e `evt-a-ocupado` está no estado declarado
- when: abrir a página de gestão de `evt-a-ocupado`
- then:
  - o painel mostra Confirmados 2
  - o painel mostra Pendentes 0
  - o painel mostra Check-ins 0
  - o painel mostra Vagas disponíveis 1
  - o painel mostra Receita "R$ 40,00"
  - o painel mostra Estornados 0
- notes: seis bullets porque o item é a leitura dos seis números de um mesmo carregamento

#### `UI-PANEL-03` — evento cancelado sem ingressos mostra tudo zerado
- given: (default)
- when: abrir a página de gestão de `evt-a-cancelado`
- then:
  - a região "Painel" está presente
  - o painel mostra Vagas disponíveis 0
  - o painel mostra Receita "R$ 0,00"
  - o painel mostra { Confirmados 0, Pendentes 0, Check-ins 0, Estornados 0 }

#### `UI-PANEL-04` — rascunho mostra a lotação como vagas disponíveis
- given: (default), e `evt-novo` com prefixo "Painel Rascunho", lotação 4 e preço "10,00", que fica em rascunho
- when: abrir a página de gestão de `evt-novo`
- then:
  - a região "Painel" está presente
  - o painel mostra Vagas disponíveis 4
  - o painel mostra Receita "R$ 0,00"
  - o painel mostra { Confirmados 0, Pendentes 0, Check-ins 0, Estornados 0 }

#### `UI-PANEL-05` — confirmado com check-in conta em Confirmados e em Check-ins
- given: (default), e `evt-novo` com prefixo "Painel Check-in", lotação 3 e preço "20,00"; `paula` fez 2 compras da vitrine com o cartão `4000000000000001`, ambas confirmadas; o primeiro desses ingressos está com check-in e o segundo não
- when: abrir a página de gestão de `evt-novo`
- then:
  - o painel mostra Confirmados 2
  - o painel mostra Check-ins 1
  - o painel mostra Receita "R$ 40,00"
  - o painel mostra Vagas disponíveis 1

#### `UI-PANEL-06` — pendente ocupa vaga e conta em Pendentes
- given: (default), e `evt-novo` com prefixo "Painel Pendente", lotação 3 e preço "20,00"; `paula` fez uma compra da vitrine com o cartão `4000000000000001`, já confirmada, e depois outra com o cartão `4000000000000003`
- when: abrir a página de gestão de `evt-novo` antes de 30 s da compra com o cartão `4000000000000003`
- then:
  - o painel mostra Pendentes 1
  - o painel mostra Vagas disponíveis 1
  - o painel mostra Confirmados 1
  - o painel mostra Receita "R$ 20,00"

#### `UI-PANEL-07` — recusado e pendente não somam na receita
- given: (default), e `evt-novo` com prefixo "Painel Receita", lotação 5 e preço "20,00"; `paula` fez uma compra da vitrine com o cartão `4000000000000001`, já confirmada; uma compra pela API com o cartão `4000000000000002` está recusada; depois, uma compra pela API com o cartão `4000000000000003`
- when: abrir a página de gestão de `evt-novo` antes de 30 s da compra com o cartão `4000000000000003`
- then:
  - o painel mostra Receita "R$ 20,00"
  - o painel mostra Confirmados 1
  - o painel mostra Pendentes 1
  - o painel mostra Vagas disponíveis 3

#### `UI-PANEL-08` — cancelamento leva o confirmado a Estornados e zera a receita
- given: (default), e `evt-novo` com prefixo "Painel Estorno", lotação 3 e preço "50,00"; `paula` fez uma compra da vitrine com o cartão `4000000000000001`, já confirmada; em seguida, `org-a` cancelou `evt-novo` pela página de gestão
- when: abrir a página de gestão de `evt-novo` 10 s depois do cancelamento
- then:
  - o painel mostra Estornados 1
  - o painel mostra Confirmados 0
  - o painel mostra Receita "R$ 0,00"
  - o painel mostra Vagas disponíveis 0
  - o painel mostra Pendentes 0

#### `UI-PANEL-09` — ingresso com check-in estornado deixa de contar em Check-ins
- given: (default), e `evt-novo` com prefixo "Painel Check-in Cancelado", lotação 3 e preço "30,00"; `paula` fez 2 compras da vitrine com o cartão `4000000000000001`, ambas confirmadas; o primeiro desses ingressos está com check-in; o painel de `evt-novo` mostra Confirmados 2 e Check-ins 1; em seguida, `org-a` cancelou `evt-novo` pela página de gestão
- when: abrir a página de gestão de `evt-novo` 10 s depois do cancelamento
- then:
  - o painel mostra Check-ins 0
  - o painel mostra Estornados 2
  - o painel mostra Confirmados 0
  - o painel mostra Receita "R$ 0,00"

#### `UI-PANEL-10` — recarregar a página atualiza os números
- given: (default), e `evt-novo` com prefixo "Painel Recarga", lotação 2 e preço "15,00"; `paula` acabou de fazer uma compra da vitrine com o cartão `4000000000000001`; `org-a` abriu a página de gestão de `evt-novo` enquanto o painel mostrava Pendentes 1 e Confirmados 0
- when: recarregar a página de gestão 6 s depois da compra
- then:
  - o painel mostra Pendentes 0
  - o painel mostra Confirmados 1
  - o painel mostra Receita "R$ 15,00"
  - o painel mostra Vagas disponíveis 1

#### `UI-PANEL-11` — receita soma o preço vigente de cada compra
- given: (default), e `evt-novo` com prefixo "Painel Preço", lotação 3 e preço "10,00"; uma compra pela API com o cartão `4000000000000001` está confirmada; depois, `org-a` mudou o preço de `evt-novo` para "15,00" na página de gestão ("Alterações salvas."); depois, uma nova compra pela API com o cartão `4000000000000001` está confirmada
- when: abrir a página de gestão de `evt-novo`
- then:
  - o painel mostra Receita "R$ 25,00"
  - o painel mostra Confirmados 2
  - o painel mostra Vagas disponíveis 1

#### `UI-PANEL-12` — vendas da vitrine e da API somam juntas
- given: (default), e `evt-novo` com prefixo "Painel Canais", lotação 4 e preço "25,00"; `paula` fez uma compra da vitrine com o cartão `4000000000000001`, já confirmada; uma compra pela API com o cartão `4000000000000001` está confirmada
- when: abrir a página de gestão de `evt-novo`
- then:
  - o painel mostra Confirmados 2
  - o painel mostra Receita "R$ 50,00"
  - o painel mostra Vagas disponíveis 2
  - o painel mostra Pendentes 0

### Panel access

**Common given:** o produto está no ar com a seed aplicada; `evt-a-ocupado` existe no estado declarado; numa sessão do navegador, `org-a` abriu a página de gestão de `evt-a-ocupado` e o painel mostra Confirmados 2; o endereço dessa página foi copiado.

#### `UI-ACCESS-01` — outro organizador não vê o painel
- given: (default), e `org-b` está logado numa sessão separada do navegador
- when: `org-b` abre o endereço copiado
- then:
  - a página mostra "Evento não encontrado."
  - a página não mostra a região "Painel"
  - a página não mostra nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"
  - a página não mostra "Meetup Lotado"

#### `UI-ACCESS-02` — participante não vê o painel
- given: (default), e `paula` está logada numa sessão separada do navegador
- when: `paula` abre o endereço copiado
- then:
  - a página não mostra a região "Painel"
  - a página não mostra nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"
  - a página não mostra "Meetup Lotado"

#### `UI-ACCESS-03` — visitante não vê o painel
- given: (default), e uma sessão separada do navegador, sem login
- when: abrir o endereço copiado nessa sessão
- then:
  - a página navega para `/entrar`
  - a página não mostra a região "Painel"
  - a página não mostra nenhum destes textos: "Confirmados", "Pendentes", "Check-ins", "Estornados", "Receita"

## E2E

**Verification mode:** Executar o sistema completo (app, worker do gateway e banco) com o gateway no modo padrão; conduzi-lo como organizador, participante e parceiro fariam, pelo navegador e pela API de parceiros; verificar o comportamento entre as camadas.

### Price and capacity change

#### `E2E-PRICE-01` — mudança de lotação e preço com vendas dos dois canais
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão do navegador e `paula` em outra; `evt-novo` com prefixo "Painel UC05", lotação 2 e preço "100,00"
- when: `paula` faz uma compra da vitrine com o cartão `4000000000000001` e uma compra pela API é feita com o cartão `4000000000000001`, ambas aguardadas até confirmadas; `org-a` tenta salvar a lotação 1; `org-a` salva o preço "150,00" e a lotação 3; uma nova compra pela API é feita com o cartão `4000000000000001` e aguardada até confirmada; `org-a` recarrega a página de gestão
- then:
  - salvar a lotação 1 é rejeitado com a mensagem "A lotação não pode ficar menor que as vagas já ocupadas." e a lotação exibida continua 2
  - salvar o preço "150,00" com a lotação 3 é aceito com "Alterações salvas."
  - a nova compra pela API responde 202 e `GET $API/tickets/<ticketId>` mostra `status` `confirmed` em até 5 s
  - o painel mostra { Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 350,00", Estornados 0 }

### Partner sale

#### `E2E-PARTNER-01` — venda pela API no check-in, no painel e no cancelamento
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão do navegador; `evt-novo` com prefixo "Painel UC03", lotação 3 e preço "30,00"
- when: uma compra pela API com o cartão `4000000000000001` é aguardada até confirmada (ingresso T1); `org-a` faz o check-in do código de T1; uma compra pela API é feita com o cartão `4000000000000003` (ingresso T2); antes de 30 s da compra de T2, `org-a` recarrega a página de gestão, lê o painel e cancela `evt-novo`; 10 s depois do cancelamento, `org-a` recarrega a página de gestão
- then:
  - o check-in do código de T1 mostra exatamente o texto "Entrada liberada"
  - depois do check-in, `GET $API/tickets/<id de T1>` mostra `checkedIn` `true`
  - antes do cancelamento, o painel mostra { Confirmados 1, Pendentes 1, Check-ins 1, Vagas disponíveis 1, Receita "R$ 30,00", Estornados 0 }
  - 10 s depois do cancelamento, `GET $API/tickets/<id de T1>` mostra `status` `refunded`
  - 10 s depois do cancelamento, `GET $API/tickets/<id de T2>` mostra `status` `cancelled`
  - depois do cancelamento, o painel mostra { Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 0,00", Estornados 1 }
- notes: seis bullets porque o critério do PRD é um único percurso da venda pela API até o cancelamento

### Cancellation

#### `E2E-CANCEL-01` — cancelamento com pendente e confirmado da API
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão do navegador; `evt-novo` com prefixo "Painel UC08", lotação 5 e preço "50,00"
- when: uma compra pela API com o cartão `4000000000000003` (T5) e, logo depois, uma com o cartão `4000000000000001` (T6); com T6 `confirmed` e antes de 30 s da compra de T5, `org-a` cancela `evt-novo` pela página de gestão; observar até 45 s depois da compra de T5; `org-a` informa o código de T6 no check-in (se o campo existir) e recarrega a página de gestão
- then:
  - `evt-novo` não aparece na vitrine
  - `evt-novo` não aparece em `GET $API/events`
  - `POST $API/events/<id de evt-novo>/purchases` com o cartão `4000000000000001` responde 404 com o body exatamente `{"error":"event_not_available"}`
  - em até 10 s do cancelamento, `GET $API/tickets/<id de T6>` mostra `status` `refunded`
  - em até 10 s do cancelamento, `GET $API/tickets/<id de T5>` mostra `status` `cancelled`
  - a página de gestão não mostra a seção "Editar evento" nem o botão "Salvar alterações"
  - passados 45 s da compra de T5, `GET $API/tickets/<id de T5>` continua mostrando `status` `cancelled`
  - o check-in do código de T6 mostra exatamente o texto "Evento cancelado", ou a seção "Check-in" mostra "Evento cancelado" no lugar do campo
  - o painel mostra { Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 0,00", Estornados 1 }
- notes: nove bullets porque o critério do PRD é um único percurso de cancelamento observado em vitrine, API, gestão, check-in e painel

### Sales burst

#### `E2E-BURST-01` — 30 compras simultâneas pela API, primeira rodada
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão do navegador; `evt-novo` com prefixo "Painel Rajada 1", lotação 5 e preço "10,00"
- when: disparar ao mesmo tempo 30 compras pela API para `evt-novo`, todas com o cartão `4000000000000001` e e-mails distintos; 10 s depois do disparo, `org-a` abre a página de gestão de `evt-novo`
- then:
  - exatamente 5 respostas têm status 202
  - exatamente 25 respostas têm status 409 com o body exatamente `{"error":"sold_out"}`
  - o painel mostra Confirmados 5
  - o painel mostra Vagas disponíveis 0
  - o painel mostra Receita "R$ 50,00"

#### `E2E-BURST-02` — 30 compras simultâneas pela API, segunda rodada com evento novo
- given: `E2E-BURST-01` já rodou; `org-a` está logada numa sessão do navegador; outro `evt-novo`, com prefixo "Painel Rajada 2", lotação 5 e preço "10,00"
- when: disparar ao mesmo tempo 30 compras pela API para esse evento, todas com o cartão `4000000000000001` e e-mails distintos; 10 s depois do disparo, `org-a` abre a página de gestão do evento
- then:
  - exatamente 5 respostas têm status 202
  - exatamente 25 respostas têm status 409 com o body exatamente `{"error":"sold_out"}`
  - o painel mostra Confirmados 5
  - o painel mostra Vagas disponíveis 0
  - o painel mostra Receita "R$ 50,00"
