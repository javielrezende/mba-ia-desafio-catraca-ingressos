# Contract: Eventos do organizador

*Gerado pelo spec-writer. Edições manuais são sobrescritas na regeneração.*

## Prerequisites

Estas condições descrevem o ambiente em que os itens deste contrato
são exercitados. Produzi-las faz parte da entrega da feature, junto
com a própria implementação — um contrato cujos prerequisites ainda
não estão atendidos não está falhando, ainda está sendo construído.
Depois que a feature for entregue, qualquer condição ausente interrompe
a execução dos itens até ser restaurada.

**Runtime services:**
- o produto está no ar, levantado por `npm run up` (serviços `db` — Postgres 16 — e `app` — Next.js), com migrations e seed aplicadas e o health-check aprovado
- há um navegador Chromium disponível para os itens de `UI` e `E2E`
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, criada pela seed. Used by: API-MANAGE-01, API-MANAGE-05, API-FORCE-01, API-FORCE-02, API-FORCE-03, API-FORCE-04, API-FORCE-05, UI-CREATE-01, UI-CREATE-02, UI-CREATE-03, UI-CREATE-04, UI-CREATE-05, UI-CREATE-06, UI-LIST-01, UI-LIST-03, UI-MANAGE-01, UI-MANAGE-02, UI-PUBLISH-01, UI-EDIT-01, UI-EDIT-02, UI-EDIT-03, UI-EDIT-04, UI-EDIT-05, UI-EDIT-06, UI-EDIT-07, UI-CANCEL-01, UI-CANCEL-02, UI-CANCEL-03, UI-CANCEL-04, UI-CANCEL-05, E2E-ISOLATION-01, E2E-LIFECYCLE-01.
- `org-b` — conta de organizador "Bruno Organizador", e-mail `organizador.b@catraca.local`, senha `catraca-org-b`, criada pela seed. Used by: API-MANAGE-02, API-FORCE-04, API-FORCE-05, UI-LIST-02, E2E-ISOLATION-01.
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, criada pela seed. Used by: API-MANAGE-03, E2E-ISOLATION-01.
- `evt-a-rascunho` — evento de `org-a` em rascunho: nome "Ensaio da Ana", local "Teatro Municipal", início daqui a 30 dias às 20:00, lotação 2, preço R$ 100,00, nenhuma vaga ocupada. Used by: API-FORCE-01, API-FORCE-03, UI-LIST-01, UI-MANAGE-01, UI-PUBLISH-01, UI-EDIT-01, UI-EDIT-02, UI-EDIT-03, UI-EDIT-05, UI-CANCEL-03.
- `evt-a-publicado` — evento de `org-a` publicado: nome "Show da Ana", local "Bar do Centro", início daqui a 30 dias às 21:00, lotação 2, preço R$ 100,00, nenhuma vaga ocupada. Used by: API-MANAGE-01, API-MANAGE-02, API-MANAGE-03, API-MANAGE-04, API-MANAGE-05, API-FORCE-01, API-FORCE-02, API-FORCE-04, API-FORCE-05, UI-LIST-01, UI-LIST-02, UI-MANAGE-02, UI-EDIT-04, UI-CANCEL-01, UI-CANCEL-02, UI-CANCEL-05.
- `evt-a-cancelado` — evento de `org-a` cancelado: nome "Festa Suspensa", local "Clube da Esquina", início daqui a 45 dias às 22:00, lotação 5, preço R$ 30,00. Used by: API-FORCE-02, API-FORCE-03, UI-LIST-01, UI-CANCEL-04.
- `evt-a-ocupado` — evento de `org-a` publicado: nome "Meetup Lotado", local "Coworking Central", início daqui a 20 dias às 19:00, lotação 3, preço R$ 20,00, com 2 vagas ocupadas registradas no contador de vagas ocupadas do próprio evento. Used by: UI-LIST-01, UI-EDIT-06, UI-EDIT-07.
- `evt-b-publicado` — evento de `org-b` publicado: nome "Workshop do Bruno", local "Sala Dois", início daqui a 40 dias às 10:00, lotação 10, preço R$ 50,00. Used by: API-FORCE-04, API-FORCE-05, UI-LIST-01, UI-LIST-02.
- todo item que altera um evento (editar, publicar, cancelar) parte do evento exatamente no estado declarado acima, e não do estado deixado por outro item

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT`
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- o cookie de sessão se chama `catraca_session`; um cookie válido de uma conta é obtido entrando com as credenciais dela em `/entrar`
- o fuso do app é `America/Sao_Paulo`; a página de gestão e a lista exibem a data e hora de início no formato `dd/mm/aaaa HH:mm` (ex.: `15/01/2027 20:00`) e os preços no formato `R$ 100,00`, com espaço comum entre `R$` e o número
- a página de gestão de um evento fica em `/organizador/eventos/<id do evento>`; a criação fica em `/organizador/eventos/novo`
- os formulários de ação da página de gestão (salvar alterações, publicar, confirmar cancelamento) enviam o identificador do evento num campo `eventId` do próprio formulário; um "envio forçado" é o reenvio de um desses formulários, com um cookie de sessão válido, depois de trocar o valor de `eventId` (ou de reenviá-lo quando a página que o exibiu já está desatualizada)

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF02.1; R01) Organizador cria evento com nome, data no mês seguinte, local, lotação 2 e preço R$ 100,00: o evento é criado. | UI-CREATE-01, E2E-LIFECYCLE-01 |
| (RF02.1; R01) Criação com lotação 0, lotação não inteira, preço R$ 0,00 ou campo obrigatório vazio é rejeitada e nenhum evento é criado. | UI-CREATE-02, UI-CREATE-03, UI-CREATE-04, UI-CREATE-05 |
| (RF02.2; R01) Criação com data de início de ontem é rejeitada; edição de um evento existente para uma data no passado é rejeitada e a data anterior é mantida. | UI-CREATE-06, UI-EDIT-05 |
| (RF02.3; R02) Evento recém-criado aparece com status "Rascunho" na lista e na página de gestão. | UI-CREATE-01, UI-LIST-03, UI-MANAGE-01 |
| (RF02.4; R02) Publicar um rascunho muda o status para "Publicado". | UI-PUBLISH-01, E2E-LIFECYCLE-01 |
| (RF02.5; R13) A lista da área de organizador do organizador A mostra só os eventos de A, e a do organizador B só os de B. | UI-LIST-01, UI-LIST-02 |
| (RF02.6; R04) Cada evento tem uma página de gestão em endereço próprio, que abre diretamente pelo endereço para o organizador dono, com as ações de editar, publicar e cancelar. | API-MANAGE-01, UI-MANAGE-01, UI-MANAGE-02 |
| (RF02.7; R13) Organizador B, participante da seed e visitante que abrem o endereço da página de gestão de um evento de A não veem nome, números nem ingressos do evento (o id no próprio endereço não conta). | API-MANAGE-02, API-MANAGE-03, API-MANAGE-04, API-FORCE-04, API-FORCE-05 |
| (RF02.8; R03) Sem ingressos vendidos, aumentar a lotação de 2 para 3 é aceito e reduzir de 3 para 1 é aceito; reduzir para 0 é rejeitado. | UI-EDIT-01, UI-EDIT-02, UI-EDIT-03 |
| (RF02.8) Editar nome, local e preço de um evento publicado é aceito e o status continua "Publicado". | UI-EDIT-04 |
| (RF02.10; R11) Cancelar um evento publicado, após confirmar, muda o status para "Cancelado"; um rascunho não oferece a ação de cancelar e a tentativa é recusada. | UI-CANCEL-01, UI-CANCEL-02, UI-CANCEL-03, UI-MANAGE-01, API-FORCE-01, E2E-LIFECYCLE-01 |
| (RF02.11; R11) A página de gestão de um evento cancelado não permite editar nem publicar; tentativas de editar ou republicar são recusadas e o evento continua "Cancelado" com os mesmos dados. | UI-CANCEL-02, UI-CANCEL-04, UI-CANCEL-05, API-FORCE-02, API-FORCE-03, E2E-LIFECYCLE-01 |
| (UC07; EDGE F01→F02; R13) Os organizadores A e B da seed entram e cada um vê na área de organizador só os próprios eventos. Como B, a lista não mostra o evento de A e o endereço copiado da página de gestão desse evento não exibe nenhum dado dele (nome, números ou ingressos). Como o participante da seed, e depois deslogado, o mesmo endereço também não exibe nenhum dado. | E2E-ISOLATION-01 |

## HTTP API

**Verification mode:** Enviar uma requisição HTTP ao serviço em execução, sem seguir redirects automaticamente; verificar status, headers e body, e o estado persistido pela página de gestão obtida em seguida com o cookie do dono.

### Event management access

**Common given:** o produto está no ar com a seed aplicada; `evt-a-publicado` existe.

#### `API-MANAGE-01` — dono abre a página de gestão pelo endereço direto
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador/eventos/<id de evt-a-publicado>`
- then:
  - status 200
  - o body contém "Show da Ana"
  - o body contém "Bar do Centro"
  - o body contém "Publicado"
  - o body contém os controles "Salvar alterações" e "Cancelar evento"

#### `API-MANAGE-02` — outro organizador recebe 404 sem nenhum dado
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-b`
- when: GET `$WEB/organizador/eventos/<id de evt-a-publicado>`
- then:
  - status 404
  - o body contém "Evento não encontrado."
  - o body não contém "Show da Ana"
  - o body não contém "Bar do Centro"
  - o body não contém "R$ 100,00"

#### `API-MANAGE-03` — participante é recusado com 403 sem nenhum dado
- given: (default), e a requisição envia um cookie `catraca_session` válido de `paula`
- when: GET `$WEB/organizador/eventos/<id de evt-a-publicado>`
- then:
  - status 403
  - o body contém "Acesso restrito a organizadores."
  - o body não contém "Show da Ana"
  - o body não contém "Bar do Centro"

#### `API-MANAGE-04` — visitante é levado à entrada sem nenhum dado
- given: (default), e a requisição não envia cookie de sessão
- when: GET `$WEB/organizador/eventos/<id de evt-a-publicado>`
- then:
  - status 307
  - header `Location` aponta para `/entrar?next=%2Forganizador%2Feventos%2F<id de evt-a-publicado>`
  - o body não contém "Show da Ana"

#### `API-MANAGE-05` — id inexistente recebe a mesma resposta do não-dono
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador/eventos/evt_inexistente0000`
- then:
  - status 404
  - o body contém "Evento não encontrado."

### Forced actions

**Common given:** o produto está no ar com a seed aplicada; os eventos citados existem no estado declarado em Persistent state.

#### `API-FORCE-01` — cancelamento forçado de um rascunho é recusado
- given: (default), com o cookie `catraca_session` de `org-a`
- when: envio forçado do formulário "Confirmar cancelamento" obtido na página `$WEB/organizador/eventos/<id de evt-a-publicado>?cancelar=1`, com `eventId` trocado pelo id de `evt-a-rascunho`
- then:
  - a página de gestão de `evt-a-rascunho`, obtida em seguida com o cookie de `org-a`, mostra o status "Rascunho"
  - essa página não contém "Cancelado"
  - a página de gestão de `evt-a-publicado` continua mostrando "Publicado"

#### `API-FORCE-02` — edição forçada de um evento cancelado é recusada
- given: (default), com o cookie `catraca_session` de `org-a`
- when: envio forçado do formulário de edição obtido na página de gestão de `evt-a-publicado`, com `eventId` trocado pelo id de `evt-a-cancelado` e o nome "Festa Reaberta", o local "Outro Lugar", a lotação 9 e o preço "99,00"
- then:
  - a página de gestão de `evt-a-cancelado`, obtida em seguida com o cookie de `org-a`, mostra o status "Cancelado"
  - essa página contém "Festa Suspensa", "Clube da Esquina" e "R$ 30,00"
  - essa página não contém "Festa Reaberta"
  - essa página não contém "Outro Lugar"

#### `API-FORCE-03` — republicação forçada de um evento cancelado é recusada
- given: (default), com o cookie `catraca_session` de `org-a`
- when: envio forçado do formulário "Publicar" obtido na página de gestão de `evt-a-rascunho`, com `eventId` trocado pelo id de `evt-a-cancelado`
- then:
  - a página de gestão de `evt-a-cancelado`, obtida em seguida com o cookie de `org-a`, mostra o status "Cancelado"
  - essa página não contém "Publicado"
  - essa página não oferece o controle "Publicar"

#### `API-FORCE-04` — outro organizador não edita evento de A por envio forçado
- given: (default), com o cookie `catraca_session` de `org-b`
- when: envio forçado do formulário de edição obtido na página de gestão de `evt-b-publicado`, com `eventId` trocado pelo id de `evt-a-publicado` e o nome "Invadido pelo Bruno"
- then:
  - a página de gestão de `evt-a-publicado`, obtida em seguida com o cookie de `org-a`, contém "Show da Ana"
  - essa página não contém "Invadido pelo Bruno"
  - a página de gestão de `evt-b-publicado`, obtida com o cookie de `org-b`, continua com o nome "Workshop do Bruno"

#### `API-FORCE-05` — outro organizador não cancela evento de A por envio forçado
- given: (default), com o cookie `catraca_session` de `org-b`
- when: envio forçado do formulário "Confirmar cancelamento" obtido na página `$WEB/organizador/eventos/<id de evt-b-publicado>?cancelar=1`, com `eventId` trocado pelo id de `evt-a-publicado`
- then:
  - a página de gestão de `evt-a-publicado`, obtida em seguida com o cookie de `org-a`, mostra o status "Publicado"
  - a página de gestão de `evt-b-publicado`, obtida com o cookie de `org-b`, continua mostrando "Publicado"

## UI

**Verification mode:** Renderizar a superfície no navegador, conduzi-la com entradas de usuário (cliques, digitação, navegação por endereço); verificar o estado observável da página (texto visível, campos, botões, navegação).

### Create event

**Common given:** `org-a` está logada e na página `$WEB/organizador/eventos/novo`; os valores de data são digitados no campo "Data e hora de início".

#### `UI-CREATE-01` — criação válida abre a gestão do novo rascunho
- given: (default), e nenhum evento de `org-a` se chama "Show de Teste"
- when: preencher Nome "Show de Teste", Data e hora de início daqui a 30 dias às 20:00, Local "Bar Teste", Lotação "2", Preço (R$) "100,00" e clicar em "Criar evento"
- then:
  - a página navega para `/organizador/eventos/<id do novo evento>`
  - a página mostra o nome "Show de Teste" e o local "Bar Teste"
  - a página mostra o status "Rascunho"
  - a página mostra a lotação 2 e o preço "R$ 100,00"
  - a página mostra a data e hora de início escolhida, no formato `dd/mm/aaaa 20:00`

#### `UI-CREATE-02` — lotação 0 é rejeitada
- given: (default)
- when: preencher Nome "Evento Lotação Zero", Data e hora de início daqui a 30 dias às 20:00, Local "Bar Teste", Lotação "0", Preço (R$) "100,00" e clicar em "Criar evento"
- then:
  - a página continua em `/organizador/eventos/novo`
  - o campo Lotação mostra "A lotação precisa ser um número inteiro de pelo menos 1."
  - a lista em `/organizador` não contém "Evento Lotação Zero"

#### `UI-CREATE-03` — lotação não inteira é rejeitada
- given: (default)
- when: preencher Nome "Evento Lotação Quebrada", Data e hora de início daqui a 30 dias às 20:00, Local "Bar Teste", Lotação "1,5", Preço (R$) "100,00" e clicar em "Criar evento"
- then:
  - a página continua em `/organizador/eventos/novo`
  - o campo Lotação mostra "A lotação precisa ser um número inteiro de pelo menos 1."
  - a lista em `/organizador` não contém "Evento Lotação Quebrada"

#### `UI-CREATE-04` — preço R$ 0,00 é rejeitado
- given: (default)
- when: preencher Nome "Evento Grátis", Data e hora de início daqui a 30 dias às 20:00, Local "Bar Teste", Lotação "2", Preço (R$) "0,00" e clicar em "Criar evento"
- then:
  - a página continua em `/organizador/eventos/novo`
  - o campo Preço (R$) mostra "O preço precisa ser maior que zero."
  - a lista em `/organizador` não contém "Evento Grátis"

#### `UI-CREATE-05` — campos obrigatórios vazios são rejeitados
- given: (default), e `org-a` tem N eventos na lista de `/organizador`
- when: deixar Nome, Data e hora de início, Local, Lotação e Preço (R$) vazios e clicar em "Criar evento"
- then:
  - a página continua em `/organizador/eventos/novo`
  - as mensagens por campo são exibidas: "Informe o nome do evento.", "Informe a data e hora de início.", "Informe o local do evento.", "A lotação precisa ser um número inteiro de pelo menos 1." e "Informe o preço do evento."
  - a lista em `/organizador` continua com N eventos
- notes: o envio com campos vazios precisa chegar ao servidor (sem bloqueio de validação nativa do navegador) para que as mensagens apareçam

#### `UI-CREATE-06` — data de início de ontem é rejeitada
- given: (default)
- when: preencher Nome "Evento de Ontem", Data e hora de início de ontem às 20:00, Local "Bar Teste", Lotação "2", Preço (R$) "100,00" e clicar em "Criar evento"
- then:
  - a página continua em `/organizador/eventos/novo`
  - o campo Data e hora de início mostra "A data de início precisa estar no futuro."
  - a lista em `/organizador` não contém "Evento de Ontem"

### Event list

#### `UI-LIST-01` — a lista de A mostra só os eventos de A
- given: `org-a` está logada; `evt-a-rascunho`, `evt-a-publicado`, `evt-a-cancelado`, `evt-a-ocupado` e `evt-b-publicado` existem
- when: abrir `$WEB/organizador`
- then:
  - a lista contém "Ensaio da Ana" com o status "Rascunho"
  - a lista contém "Show da Ana" com o status "Publicado"
  - a lista contém "Festa Suspensa" com o status "Cancelado"
  - a lista contém "Meetup Lotado" com o status "Publicado"
  - cada linha mostra a data de início do evento no formato `dd/mm/aaaa HH:mm`
  - a lista não contém "Workshop do Bruno"

#### `UI-LIST-02` — a lista de B mostra só os eventos de B
- given: `org-b` está logado; `evt-a-publicado` e `evt-b-publicado` existem
- when: abrir `$WEB/organizador`
- then:
  - a lista contém "Workshop do Bruno" com o status "Publicado"
  - a lista não contém "Show da Ana"
  - a lista não contém "Ensaio da Ana"

#### `UI-LIST-03` — evento recém-criado aparece como Rascunho na lista
- given: `org-a` acabou de criar o evento "Show de Teste" como em `UI-CREATE-01`
- when: abrir `$WEB/organizador`
- then:
  - a lista contém "Show de Teste"
  - a linha de "Show de Teste" mostra o status "Rascunho"

### Manage event

**Common given:** `org-a` está logada.

#### `UI-MANAGE-01` — página de gestão de um rascunho, aberta pelo endereço
- given: (default), e `evt-a-rascunho` existe
- when: digitar na barra de endereços `$WEB/organizador/eventos/<id de evt-a-rascunho>` e abrir
- then:
  - a página mostra "Ensaio da Ana", "Teatro Municipal", a lotação 2 e "R$ 100,00"
  - a página mostra o status "Rascunho"
  - a página oferece o formulário de edição com o botão "Salvar alterações"
  - a página oferece o botão "Publicar"
  - a página não oferece "Cancelar evento"

#### `UI-MANAGE-02` — página de gestão de um evento publicado
- given: (default), e `evt-a-publicado` existe
- when: abrir `$WEB/organizador/eventos/<id de evt-a-publicado>`
- then:
  - a página mostra o status "Publicado"
  - a página oferece o botão "Salvar alterações"
  - a página oferece "Cancelar evento"
  - a página não oferece "Publicar"

### Publish event

#### `UI-PUBLISH-01` — publicar um rascunho
- given: `org-a` está logada na página de gestão de `evt-a-rascunho`
- when: clicar em "Publicar"
- then:
  - a página de gestão mostra o status "Publicado"
  - a página não oferece mais "Publicar"
  - a página passa a oferecer "Cancelar evento"
  - em `$WEB/organizador`, a linha de "Ensaio da Ana" mostra "Publicado"

### Edit event

**Common given:** `org-a` está logada na página de gestão do evento citado, no formulário de edição.

#### `UI-EDIT-01` — aumentar a lotação de 2 para 3 sem ingressos
- given: (default), no evento `evt-a-rascunho` (lotação 2, nenhuma vaga ocupada)
- when: trocar Lotação para "3" e clicar em "Salvar alterações"
- then:
  - a página mostra "Alterações salvas."
  - o resumo do evento mostra a lotação 3
  - após recarregar a página, a lotação continua 3

#### `UI-EDIT-02` — reduzir a lotação de 3 para 1 sem ingressos
- given: (default), no evento `evt-a-rascunho` com a lotação já em 3 e nenhuma vaga ocupada
- when: trocar Lotação para "1" e clicar em "Salvar alterações"
- then:
  - a página mostra "Alterações salvas."
  - o resumo do evento mostra a lotação 1

#### `UI-EDIT-03` — reduzir a lotação para 0 é rejeitado
- given: (default), no evento `evt-a-rascunho` (lotação 2)
- when: trocar Lotação para "0" e clicar em "Salvar alterações"
- then:
  - o campo Lotação mostra "A lotação precisa ser um número inteiro de pelo menos 1."
  - a página não mostra "Alterações salvas."
  - após recarregar a página, o resumo mostra a lotação 2

#### `UI-EDIT-04` — editar nome, local e preço de um evento publicado
- given: (default), no evento `evt-a-publicado`
- when: trocar Nome para "Show da Ana Extra", Local para "Bar Novo" e Preço (R$) para "120,00" e clicar em "Salvar alterações"
- then:
  - a página mostra "Alterações salvas."
  - o resumo mostra "Show da Ana Extra", "Bar Novo" e "R$ 120,00"
  - a página continua mostrando o status "Publicado"
  - após recarregar a página, os três valores novos continuam exibidos

#### `UI-EDIT-05` — editar a data para o passado é rejeitado e a data anterior é mantida
- given: (default), no evento `evt-a-rascunho` (início daqui a 30 dias às 20:00)
- when: trocar Data e hora de início para ontem às 20:00 e clicar em "Salvar alterações"
- then:
  - o campo Data e hora de início mostra "A data de início precisa estar no futuro."
  - após recarregar a página, o resumo mostra a data de início de daqui a 30 dias às 20:00

#### `UI-EDIT-06` — lotação abaixo das vagas ocupadas é rejeitada
- given: (default), no evento `evt-a-ocupado` (lotação 3, 2 vagas ocupadas)
- when: trocar Lotação para "1" e clicar em "Salvar alterações"
- then:
  - o campo Lotação mostra "A lotação não pode ficar menor que as vagas já ocupadas."
  - a página não mostra "Alterações salvas."
  - após recarregar a página, o resumo mostra a lotação 3

#### `UI-EDIT-07` — lotação igual às vagas ocupadas é aceita
- given: (default), no evento `evt-a-ocupado` (lotação 3, 2 vagas ocupadas)
- when: trocar Lotação para "2" e clicar em "Salvar alterações"
- then:
  - a página mostra "Alterações salvas."
  - o resumo mostra a lotação 2

### Cancel event

**Common given:** `org-a` está logada.

#### `UI-CANCEL-01` — "Cancelar evento" pede confirmação e ainda não cancela
- given: (default), na página de gestão de `evt-a-publicado`
- when: clicar em "Cancelar evento"
- then:
  - a página mostra o aviso "O cancelamento é irreversível."
  - a página oferece o botão "Confirmar cancelamento"
  - a página continua mostrando o status "Publicado"

#### `UI-CANCEL-02` — confirmar o cancelamento muda o status e remove os controles
- given: (default), na página de gestão de `evt-a-publicado`, com a confirmação aberta como em `UI-CANCEL-01`
- when: clicar em "Confirmar cancelamento"
- then:
  - a página mostra o status "Cancelado"
  - a página não oferece "Salvar alterações" nem nenhum campo de edição
  - a página não oferece "Publicar"
  - a página não oferece "Cancelar evento"
  - em `$WEB/organizador`, a linha de "Show da Ana" mostra "Cancelado"

#### `UI-CANCEL-03` — rascunho não oferece a ação de cancelar
- given: (default), e `evt-a-rascunho` existe
- when: abrir `$WEB/organizador/eventos/<id de evt-a-rascunho>?cancelar=1`
- then:
  - a página mostra o status "Rascunho"
  - a página não oferece "Cancelar evento"
  - a página não oferece "Confirmar cancelamento"

#### `UI-CANCEL-04` — página de evento cancelado é somente leitura
- given: (default), e `evt-a-cancelado` existe
- when: abrir `$WEB/organizador/eventos/<id de evt-a-cancelado>`
- then:
  - a página mostra "Festa Suspensa", "Clube da Esquina", a lotação 5 e "R$ 30,00"
  - a página mostra o status "Cancelado" e o aviso "Este evento foi cancelado."
  - a página não oferece "Salvar alterações" nem nenhum campo de edição
  - a página não oferece "Publicar"

#### `UI-CANCEL-05` — edição a partir de uma aba antiga é recusada depois do cancelamento
- given: (default), e a página de gestão de `evt-a-publicado` está aberta em duas abas
- when: na primeira aba, cancelar o evento com "Cancelar evento" e "Confirmar cancelamento"; na segunda aba, sem recarregar, trocar Nome para "Show Ressuscitado" e clicar em "Salvar alterações"
- then:
  - a segunda aba mostra "Este evento foi cancelado e não pode ser alterado."
  - a segunda aba não mostra "Alterações salvas."
  - após recarregar a segunda aba, a página mostra o status "Cancelado" e o nome "Show da Ana"
  - a página recarregada não contém "Show Ressuscitado"

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados; conduzi-lo pelo navegador como um usuário real faria; verificar o comportamento entre as camadas, inclusive o estado persistido após recarregar e após trocar de conta.

### Organizer isolation

#### `E2E-ISOLATION-01` — cada organizador só vê os próprios eventos e o endereço copiado não vaza dados
- given: o produto está no ar com a seed aplicada; nenhuma conta está logada no navegador
- when: entrar como `org-a` pela interface, criar o evento "Evento Exclusivo da Ana" (local "Galpão da Ana", lotação 2, preço "100,00", início daqui a 30 dias às 20:00), copiar o endereço da página de gestão aberta, sair; entrar como `org-b`, abrir `$WEB/organizador` e depois o endereço copiado, sair; entrar como `paula` e abrir o endereço copiado, sair; abrir o endereço copiado como visitante
- then:
  - a lista de `org-a` contém "Evento Exclusivo da Ana"
  - a lista de `org-b` não contém "Evento Exclusivo da Ana"
  - como `org-b`, o endereço copiado mostra "Evento não encontrado." e não mostra "Evento Exclusivo da Ana", "Galpão da Ana" nem "R$ 100,00"
  - como `paula`, o endereço copiado mostra "Acesso restrito a organizadores." e não mostra "Evento Exclusivo da Ana" nem "Galpão da Ana"
  - como visitante, o endereço copiado leva à página de entrada e não mostra "Evento Exclusivo da Ana" nem "Galpão da Ana"

### Event lifecycle

#### `E2E-LIFECYCLE-01` — criar, publicar e cancelar persiste entre sessões
- given: o produto está no ar com a seed aplicada; `org-a` está logada
- when: criar o evento "Ciclo Completo" (local "Casa de Shows", lotação 2, preço "100,00", início daqui a 30 dias às 20:00), clicar em "Publicar", clicar em "Cancelar evento" e "Confirmar cancelamento", sair, entrar de novo como `org-a` e abrir a página de gestão de "Ciclo Completo" pela lista
- then:
  - depois de criar, a página de gestão mostra "Rascunho"
  - depois de publicar, a página de gestão mostra "Publicado"
  - depois de entrar de novo, a lista mostra "Ciclo Completo" com o status "Cancelado"
  - a página de gestão reaberta mostra "Cancelado" e não oferece "Salvar alterações", "Publicar" nem "Cancelar evento"
