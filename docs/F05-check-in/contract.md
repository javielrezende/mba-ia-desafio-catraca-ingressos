# Contract: Check-in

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
- para o item `E2E` que lê o estado persistido, o Postgres do produto está acessível no host (`DATABASE_URL` apontando para `localhost:$DB_PORT`)
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: API-ACCESS-01, API-ACCESS-04, API-FORCE-01, API-FORCE-02, API-FORCE-03, UI-CHECKIN-01, UI-CHECKIN-02, UI-CHECKIN-03, UI-CHECKIN-04, UI-CHECKIN-05, UI-CHECKIN-06, UI-CHECKIN-07, UI-CHECKIN-08, UI-CHECKIN-09, UI-CHECKIN-10, UI-CHECKIN-11, UI-CHECKIN-12, UI-CANCELLED-01, UI-CANCELLED-02, UI-CANCELLED-03, UI-CANCELLED-04, UI-CANCELLED-05, E2E-GATE-01, E2E-PENDING-01, E2E-STATUS-01, E2E-CONCURRENT-01.
- `org-b` — conta de organizador "Bruno Organizador", e-mail `organizador.b@catraca.local`, senha `catraca-org-b`, criada pela seed. Used by: API-ACCESS-02, API-FORCE-01, UI-OWNER-01.
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed. Used by: API-ACCESS-03, API-FORCE-02, UI-CHECKIN-02, UI-CHECKIN-03, UI-CHECKIN-06, UI-CHECKIN-07, UI-CHECKIN-09, UI-CANCELLED-01, UI-CANCELLED-02, UI-CANCELLED-03, E2E-GATE-01, E2E-PENDING-01, E2E-STATUS-01.
- `evt-a-ocupado` — evento de `org-a` publicado: nome "Meetup Lotado" (id `evt_seedaocupado`), local "Coworking Central", início daqui a 20 dias às 19:00, lotação 3, preço R$ 20,00, com 2 ingressos `confirmed` vendidos pelo canal de parceiros (comprador `comprador.seed@catraca.local`), de códigos `SEEDMTA2` e `SEEDMTB3`, ambos sem check-in. Used by: API-ACCESS-01, API-ACCESS-02, API-ACCESS-03, API-FORCE-01, API-FORCE-02, API-FORCE-03, UI-CHECKIN-01, UI-CHECKIN-04, UI-CHECKIN-05, UI-CHECKIN-08, UI-CHECKIN-09, UI-CHECKIN-10, UI-CHECKIN-11, UI-CHECKIN-12, UI-OWNER-01, E2E-CONCURRENT-01.
- `evt-a-esgotado` — evento de `org-a` publicado: nome "Sessão Esgotada" (id `evt_seedaesgotado`), local "Cine Pequeno", lotação 1, preço R$ 40,00, com 1 ingresso `confirmed` vendido pelo canal de parceiros, de código `SEEDESG4`, sem check-in. Used by: UI-CHECKIN-05, UI-CHECKIN-12, UI-CANCELLED-04, E2E-GATE-01.
- `evt-a-cancelado` — evento de `org-a` cancelado: nome "Festa Suspensa" (id `evt_seedacancelado`), local "Clube da Esquina", lotação 5, preço R$ 30,00, sem ingressos. Used by: API-ACCESS-04, UI-CANCELLED-04, UI-CANCELLED-05.
- `evt-b-publicado` — evento de `org-b` publicado: nome "Workshop do Bruno" (id `evt_seedbpublicado`), local "Sala Dois", lotação 10, preço R$ 50,00, sem ingressos. Used by: API-FORCE-01, UI-CHECKIN-09.
- `evt-novo` — evento de `org-a` criado e publicado pela área de organizador especificamente para o item, com nome único por execução (o prefixo indicado no item seguido de um sufixo), início daqui a 30 dias às 20:00, a lotação e o preço indicados no item, sem ingressos no começo do item. Used by: UI-CHECKIN-02, UI-CHECKIN-03, UI-CHECKIN-06, UI-CHECKIN-07, UI-CANCELLED-01, UI-CANCELLED-02, UI-CANCELLED-03, E2E-GATE-01, E2E-PENDING-01, E2E-STATUS-01.
- todo item parte dos eventos de exemplo e dos ingressos da seed exatamente no estado declarado acima, e não do estado deixado por outro item; cada execução da seed devolve esses eventos e ingressos a esse estado, inclusive sem check-in

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o gateway roda no modo padrão: `GATEWAY_DELAY_SCALE` não está definida ou vale `1`; nenhuma chave de pagamento existe ou é necessária
- o cookie de sessão se chama `catraca_session`; um cookie válido de uma conta é obtido entrando com as credenciais dela em `/entrar`
- a página de gestão de um evento fica em `/organizador/eventos/<id do evento>`; a vitrine em `/`, a página pública de um evento em `/eventos/<id do evento>` e a lista do participante em `/meus-ingressos`
- a página de gestão tem uma seção com o título "Check-in", com o campo "Código do ingresso" e o botão "Fazer check-in"; o resultado do check-in aparece numa região própria dessa seção, com a função de acessibilidade `status`, cujo texto é só a mensagem exibida
- "mostra exatamente o texto X" compara a mensagem byte a byte, com acentuação e caixa, sem ponto final e sem texto adicional na região do resultado
- o formulário de check-in envia o identificador do evento num campo `eventId` e o código num campo `code`; um "envio forçado" é o reenvio desse formulário, obtido na página de gestão indicada no item, com o cookie indicado no item (ou sem cookie) e, quando o item diz, com o valor de `eventId` trocado
- os instantes "antes de N s" e "após N s" dos itens contam a partir do clique em "Comprar ingresso" da compra indicada; um ingresso "confirmado" ou "recusado" é aquele já exibido com esse status em "Meus ingressos" de quem o comprou

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF05.1, RF05.2, RF05.3; R10) Ingresso confirmado comprado na vitrine: o primeiro check-in exibe "Entrada liberada"; o segundo, com o mesmo código, exibe "Ingresso já utilizado". | UI-CHECKIN-01, UI-CHECKIN-02, UI-CHECKIN-03, API-ACCESS-01, E2E-GATE-01, E2E-CONCURRENT-01 |
| (RF05.2; R10) Ingresso pendente (cartão 4000000000000003) exibe "Ingresso não confirmado"; ingresso recusado exibe "Ingresso não confirmado". | UI-CHECKIN-06, UI-CHECKIN-07, E2E-PENDING-01 |
| (RF05.2; R10) O código "ZZZZZZZZ" exibe "Ingresso inválido para este evento"; o código de um ingresso confirmado de outro evento exibe "Ingresso inválido para este evento". | UI-CHECKIN-04, UI-CHECKIN-05, UI-CHECKIN-09, UI-CHECKIN-12 |
| (RF05.2, RF05.4; R10) Depois que o evento é cancelado na página de gestão, o código de um ingresso dele exibe "Evento cancelado", ou a mensagem "Evento cancelado" aparece no lugar do campo de check-in. | UI-CANCELLED-01, UI-CANCELLED-02, UI-CANCELLED-03, UI-CANCELLED-04, UI-CANCELLED-05, API-ACCESS-04 |
| (RF05.3) O check-in não muda o status exibido do ingresso em "Meus ingressos" (continua "confirmado"). | E2E-STATUS-01 |
| (RF05.5; R13) Organizador B não consegue fazer check-in em evento de A: a página de gestão de A não oferece o campo a B e uma tentativa forçada é recusada sem registrar check-in. | API-ACCESS-02, API-ACCESS-03, API-FORCE-01, API-FORCE-02, API-FORCE-03, UI-OWNER-01 |
| (UC06; EDGE F02→F05; EDGE F03→F05; R10) Na página de gestão do evento: o código de um ingresso confirmado da vitrine resulta em "Entrada liberada" e, de novo, em "Ingresso já utilizado"; o código de um ingresso pendente resulta em "Ingresso não confirmado"; o código de um ingresso de outro evento e "ZZZZZZZZ" resultam em "Ingresso inválido para este evento". Depois que o evento é cancelado na página de gestão, o código de um ingresso dele resulta em "Evento cancelado" (ou a mensagem aparece no lugar do campo), e o código de um ingresso de outro evento continua resultando em "Ingresso inválido para este evento". | E2E-GATE-01 |

## HTTP API

**Verification mode:** Enviar uma requisição HTTP ao serviço em execução, sem seguir redirects automaticamente; verificar status, headers e body, e o estado persistido pelo check-in feito em seguida pelo organizador dono na página de gestão.

### Check-in access

**Common given:** o produto está no ar com a seed aplicada; `evt-a-ocupado` existe no estado declarado.

#### `API-ACCESS-01` — dono recebe a página de gestão com o check-in
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 200
  - o body contém "Check-in"
  - o body contém "Código do ingresso"
  - o body contém "Fazer check-in"

#### `API-ACCESS-02` — outro organizador recebe 404 sem o campo de check-in
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-b`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 404
  - o body contém "Evento não encontrado."
  - o body não contém "Código do ingresso"
  - o body não contém "Fazer check-in"
  - o body não contém "Meetup Lotado"

#### `API-ACCESS-03` — participante recebe 403 sem o campo de check-in
- given: (default), e a requisição envia um cookie `catraca_session` válido de `paula`
- when: GET `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - status 403
  - o body não contém "Código do ingresso"
  - o body não contém "Fazer check-in"

#### `API-ACCESS-04` — evento cancelado mantém o campo de check-in para o dono
- given: o produto está no ar com a seed aplicada; `evt-a-cancelado` existe; a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador/eventos/<id de evt-a-cancelado>`
- then:
  - status 200
  - o body contém "Cancelado"
  - o body contém "Código do ingresso"
  - o body contém "Fazer check-in"

### Forced check-in

**Common given:** o produto está no ar com a seed aplicada; `evt-a-ocupado` existe com o ingresso `SEEDMTA2` sem check-in.

#### `API-FORCE-01` — outro organizador não faz check-in em evento de A por envio forçado
- given: (default), e `evt-b-publicado` existe; a requisição envia o cookie `catraca_session` de `org-b`
- when: envio forçado do formulário de check-in obtido na página de gestão de `evt-b-publicado`, com `eventId` trocado pelo id de `evt-a-ocupado` e `code` "SEEDMTA2"
- then:
  - a resposta contém "Evento não encontrado."
  - a resposta não contém "Entrada liberada"
  - a resposta não contém "Meetup Lotado"
  - o check-in de "SEEDMTA2" feito em seguida por `org-a` na página de gestão de `evt-a-ocupado` mostra exatamente o texto "Entrada liberada"

#### `API-FORCE-02` — participante não faz check-in por envio forçado
- given: (default); a requisição envia o cookie `catraca_session` de `paula`
- when: envio forçado do formulário de check-in obtido por `org-a` na página de gestão de `evt-a-ocupado`, com `code` "SEEDMTA2"
- then:
  - status 403
  - a resposta não contém "Entrada liberada"
  - o check-in de "SEEDMTA2" feito em seguida por `org-a` na página de gestão de `evt-a-ocupado` mostra exatamente o texto "Entrada liberada"

#### `API-FORCE-03` — visitante não faz check-in por envio forçado
- given: (default); a requisição não envia cookie de sessão
- when: envio forçado do formulário de check-in obtido por `org-a` na página de gestão de `evt-a-ocupado`, com `code` "SEEDMTA2"
- then:
  - a resposta é um redirect cujo `Location` aponta para `/entrar?next=%2Forganizador%2Feventos%2F<id de evt-a-ocupado>`
  - a resposta não contém "Entrada liberada"
  - o check-in de "SEEDMTA2" feito em seguida por `org-a` na página de gestão de `evt-a-ocupado` mostra exatamente o texto "Entrada liberada"

## UI

**Verification mode:** Renderizar a superfície no navegador, conduzi-la com entradas de usuário (cliques, digitação, navegação por endereço); verificar o estado observável da página (texto visível, campos, foco, botões, navegação).

### Check-in

**Common given:** o produto está no ar com a seed aplicada, com o gateway no modo padrão; `org-a` está logada numa sessão do navegador, na página de gestão do evento indicado no item.

#### `UI-CHECKIN-01` — dono vê a seção de check-in na página de gestão
- given: (default), na página de gestão de `evt-a-ocupado`
- when: abrir `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - a página tem uma seção com o título "Check-in"
  - a seção mostra o campo "Código do ingresso", vazio
  - a seção oferece o botão "Fazer check-in"
  - nenhuma das mensagens "Ingresso inválido para este evento", "Evento cancelado", "Ingresso não confirmado", "Ingresso já utilizado" e "Entrada liberada" aparece antes do primeiro envio

#### `UI-CHECKIN-02` — ingresso confirmado da vitrine libera a entrada
- given: (default); um `evt-novo` "Portaria" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, comprou pela vitrine um ingresso com o cartão "4000000000000001", já confirmado, de código anotado como `C1`; `org-a` está na página de gestão desse evento
- when: digitar `C1` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Entrada liberada"
  - a página continua em `/organizador/eventos/<id do evento>`
  - o campo "Código do ingresso" fica vazio
  - o campo "Código do ingresso" fica com o foco

#### `UI-CHECKIN-03` — segundo check-in do mesmo ingresso
- given: (default); o mesmo cenário de `UI-CHECKIN-02`, logo depois de `C1` ter resultado em "Entrada liberada"
- when: digitar `C1` de novo em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso já utilizado"
  - o resultado não mostra "Entrada liberada"
  - o campo "Código do ingresso" fica vazio

#### `UI-CHECKIN-04` — código inexistente
- given: (default), na página de gestão de `evt-a-ocupado`
- when: digitar "ZZZZZZZZ" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o campo "Código do ingresso" fica vazio

#### `UI-CHECKIN-05` — ingresso confirmado de outro evento do mesmo organizador
- given: (default), na página de gestão de `evt-a-ocupado`; `SEEDESG4` é um ingresso confirmado de `evt-a-esgotado`
- when: digitar "SEEDESG4" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o resultado não mostra "Entrada liberada"

#### `UI-CHECKIN-06` — ingresso pendente não entra
- given: (default); um `evt-novo` "Pendente" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, acabou de comprar pela vitrine um ingresso com o cartão "4000000000000003", exibido como "pendente", de código anotado como `C2`; `org-a` está na página de gestão desse evento
- when: antes de 25 s da compra, digitar `C2` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso não confirmado"
  - o resultado não mostra "Entrada liberada"

#### `UI-CHECKIN-07` — ingresso recusado não entra
- given: (default); um `evt-novo` "Recusado" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, comprou pela vitrine um ingresso com o cartão "4000000000000002", já recusado, de código anotado como `C4`; `org-a` está na página de gestão desse evento
- when: digitar `C4` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso não confirmado"
  - o resultado não mostra "Entrada liberada"

#### `UI-CHECKIN-08` — ingresso do canal de parceiros também entra
- given: (default), na página de gestão de `evt-a-ocupado`; `SEEDMTB3` é um ingresso confirmado desse evento, vendido pelo canal de parceiros, sem check-in
- when: digitar "SEEDMTB3" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Entrada liberada"

#### `UI-CHECKIN-09` — ingresso de evento de outro organizador
- given: (default), na página de gestão de `evt-a-ocupado`; `paula`, noutra sessão, comprou pela vitrine um ingresso de `evt-b-publicado` com o cartão "4000000000000001", já confirmado, de código anotado como `C3`
- when: digitar `C3` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o resultado não mostra "Entrada liberada"

#### `UI-CHECKIN-10` — código vazio pede o código sem mensagem de R10
- given: (default), na página de gestão de `evt-a-ocupado`
- when: deixar "Código do ingresso" vazio e clicar em "Fazer check-in"
- then:
  - o campo "Código do ingresso" mostra "Informe o código do ingresso."
  - nenhuma das mensagens "Ingresso inválido para este evento", "Evento cancelado", "Ingresso não confirmado", "Ingresso já utilizado" e "Entrada liberada" aparece
  - a página continua em `/organizador/eventos/<id de evt-a-ocupado>`
- notes: o envio precisa chegar ao servidor (sem bloqueio de validação nativa do navegador); um código só com espaços tem o mesmo resultado

#### `UI-CHECKIN-11` — código em minúsculas e com espaços nas pontas é aceito
- given: (default), na página de gestão de `evt-a-ocupado`; `SEEDMTA2` está sem check-in
- when: digitar " seedmta2 " (com um espaço antes e outro depois) em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Entrada liberada"

#### `UI-CHECKIN-12` — ingresso com check-in noutro evento continua inválido aqui
- given: (default); `SEEDMTA2` já resultou em "Entrada liberada" na página de gestão de `evt-a-ocupado`; `org-a` está na página de gestão de `evt-a-esgotado`
- when: digitar "SEEDMTA2" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o resultado não mostra "Ingresso já utilizado"

### Cancelled event

**Common given:** o produto está no ar com a seed aplicada, com o gateway no modo padrão; `org-a` está logada numa sessão do navegador; "cancelar pela página de gestão" é clicar em "Cancelar evento" e depois em "Confirmar cancelamento", e a página passa a mostrar o status "Cancelado".

#### `UI-CANCELLED-01` — ingresso confirmado de evento cancelado não entra
- given: (default); um `evt-novo` "Cancelado na Porta" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, comprou pela vitrine um ingresso com o cartão "4000000000000001", já confirmado, de código anotado como `C5`; depois, `org-a` cancelou esse evento pela página de gestão e continua nela
- when: digitar `C5` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Evento cancelado"
  - o resultado não mostra "Entrada liberada"
  - o campo "Código do ingresso" continua disponível, vazio

#### `UI-CANCELLED-02` — ingresso pendente de evento cancelado mostra "Evento cancelado"
- given: (default); um `evt-novo` "Cancelado Pendente" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, comprou pela vitrine um ingresso com o cartão "4000000000000003", de código anotado como `C6`; antes de 20 s dessa compra, `org-a` cancelou o evento pela página de gestão e continua nela
- when: antes de 25 s da compra, digitar `C6` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Evento cancelado"
  - o resultado não mostra "Ingresso não confirmado"

#### `UI-CANCELLED-03` — ingresso com check-in de evento cancelado mostra "Evento cancelado"
- given: (default); um `evt-novo` "Cancelado Depois" com lotação 3 e preço R$ 20,00, em que `paula`, noutra sessão, comprou pela vitrine um ingresso com o cartão "4000000000000001", já confirmado, de código anotado como `C7`; `C7` resultou em "Entrada liberada" na página de gestão; depois, `org-a` cancelou o evento pela página de gestão e continua nela
- when: digitar `C7` em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Evento cancelado"
  - o resultado não mostra "Ingresso já utilizado"

#### `UI-CANCELLED-04` — em evento cancelado, ingresso de outro evento continua inválido
- given: (default), na página de gestão de `evt-a-cancelado`; `SEEDESG4` é um ingresso confirmado de `evt-a-esgotado`
- when: digitar "SEEDESG4" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o resultado não mostra "Evento cancelado"

#### `UI-CANCELLED-05` — em evento cancelado, código inexistente continua inválido
- given: (default), na página de gestão de `evt-a-cancelado`
- when: digitar "ZZZZZZZZ" em "Código do ingresso" e clicar em "Fazer check-in"
- then:
  - o resultado do check-in mostra exatamente o texto "Ingresso inválido para este evento"
  - o resultado não mostra "Evento cancelado"

### Owner only

#### `UI-OWNER-01` — outro organizador não recebe o campo de check-in
- given: o produto está no ar com a seed aplicada; `org-b` está logado no navegador; `evt-a-ocupado` existe
- when: abrir `$WEB/organizador/eventos/<id de evt-a-ocupado>`
- then:
  - a página mostra "Evento não encontrado."
  - a página não mostra o campo "Código do ingresso"
  - a página não oferece o botão "Fazer check-in"
  - a página não mostra "Meetup Lotado"

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados, com o gateway no modo padrão; conduzi-lo pelo navegador como usuários reais fariam, com sessões simultâneas de contas diferentes; verificar o comportamento entre as camadas e o estado persistido após recarregar.

### Gate check-in

#### `E2E-GATE-01` — portaria de um evento do começo ao cancelamento
- given: o produto está no ar com a seed aplicada; `org-a` está logada numa sessão e `paula` noutra; `SEEDESG4` é um ingresso confirmado de `evt-a-esgotado`
- when: como `org-a`, criar e publicar um `evt-novo` "Show da Portaria" com lotação 5 e preço R$ 20,00; como `paula`, comprá-lo pela vitrine com o cartão "4000000000000001" (código `C1`) e esperar "confirmado" em "Meus ingressos"; como `paula`, comprá-lo de novo com o cartão "4000000000000003" (código `C2`); como `org-a`, na página de gestão do evento, fazer o check-in, nesta ordem, de `C1`, `C1`, `C2` (antes de 25 s da compra de `C2`), "SEEDESG4" e "ZZZZZZZZ"; cancelar o evento pela página de gestão ("Cancelar evento" e "Confirmar cancelamento"); fazer o check-in de `C1` e depois de "SEEDESG4"
- then:
  - o primeiro check-in de `C1` mostra exatamente o texto "Entrada liberada"
  - o segundo check-in de `C1` mostra exatamente o texto "Ingresso já utilizado"
  - o check-in de `C2` mostra exatamente o texto "Ingresso não confirmado"
  - o check-in de "SEEDESG4" antes do cancelamento mostra exatamente o texto "Ingresso inválido para este evento"
  - o check-in de "ZZZZZZZZ" mostra exatamente o texto "Ingresso inválido para este evento"
  - depois do cancelamento, o check-in de `C1` mostra exatamente o texto "Evento cancelado"
  - depois do cancelamento, o check-in de "SEEDESG4" mostra exatamente o texto "Ingresso inválido para este evento"
- notes: 7 asserções porque o critério UC06 é um percurso único com uma mensagem por passo

### Pending then confirmed

#### `E2E-PENDING-01` — recusa por pendência não registra check-in e o ingresso entra depois de confirmado
- given: o produto está no ar com a seed aplicada; um `evt-novo` "Espera" com lotação 3 e preço R$ 20,00; `paula` está logada numa sessão e `org-a` noutra, na página de gestão desse evento
- when: como `paula`, comprar pela vitrine com o cartão "4000000000000003" (código `C8`); como `org-a`, antes de 25 s da compra, fazer o check-in de `C8`; como `paula`, recarregar "Meus ingressos" 41 s após a compra; como `org-a`, fazer o check-in de `C8` de novo
- then:
  - o primeiro check-in de `C8` mostra exatamente o texto "Ingresso não confirmado"
  - 41 s após a compra, "Meus ingressos" mostra a linha de "Espera…" com o status "confirmado"
  - o segundo check-in de `C8` mostra exatamente o texto "Entrada liberada"

### Ticket status

#### `E2E-STATUS-01` — check-in não muda o status do ingresso
- given: o produto está no ar com a seed aplicada; um `evt-novo` "Status Intacto" com lotação 3 e preço R$ 20,00, em que `paula` comprou pela vitrine um ingresso com o cartão "4000000000000001", já exibido como "confirmado" em "Meus ingressos", de código anotado como `C9`; `org-a` está logada noutra sessão, na página de gestão desse evento
- when: como `org-a`, fazer o check-in de `C9`; como `paula`, recarregar `$WEB/meus-ingressos`; como `org-a`, recarregar a página de gestão e fazer o check-in de `C9` de novo
- then:
  - o primeiro check-in de `C9` mostra exatamente o texto "Entrada liberada"
  - depois do check-in, a linha de "Status Intacto…" em "Meus ingressos" mostra o status "confirmado"
  - depois de recarregar a gestão, o check-in de `C9` mostra exatamente o texto "Ingresso já utilizado"
  - no banco, o ingresso de código `C9` tem status `confirmed`
  - no banco, o ingresso de código `C9` tem o momento do check-in preenchido

### Concurrent check-in

#### `E2E-CONCURRENT-01` — dois check-ins simultâneos do mesmo código liberam uma entrada só
- given: o produto está no ar com a seed aplicada; `org-a` está logada em duas sessões independentes, ambas na página de gestão de `evt-a-ocupado`, cada uma com "SEEDMTB3" digitado em "Código do ingresso"; `SEEDMTB3` está sem check-in
- when: clicar em "Fazer check-in" nas duas sessões ao mesmo tempo
- then:
  - exatamente uma sessão mostra exatamente o texto "Entrada liberada"
  - exatamente uma sessão mostra exatamente o texto "Ingresso já utilizado"
