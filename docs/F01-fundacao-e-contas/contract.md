# Contract: Fundação e contas

*Gerado pelo spec-writer. Edições manuais são sobrescritas na regeneração.*

## Prerequisites

Estas condições descrevem o ambiente em que os itens deste contrato
são exercitados. Produzi-las faz parte da entrega da feature, junto
com a própria implementação — um contrato cujos prerequisites ainda
não estão atendidos não está falhando, ainda está sendo construído.
Depois que a feature for entregue, qualquer condição ausente interrompe
a execução dos itens até ser restaurada.

**Runtime services:**
- no host existem apenas Docker Engine com Compose v2, Git e Node.js LTS; nenhum outro runtime é instalado no host
- o produto é levantado por `npm run up` (serviços `db` — Postgres 16 — e `app` — Next.js) e derrubado por `npm run down`; ambos funcionam sem `npm ci` prévio
- os itens de `HTTP API`, `UI` e `E2E` assumem o produto no ar, com migrations e seed aplicadas e o health-check aprovado; os itens de `CLI` partem do estado descrito no próprio `given`
- há um navegador Chromium disponível para os itens de `UI` e `E2E`
- para o item de gates, as dependências do projeto estão instaladas no host (`npm ci`) e o Docker está acessível ao usuário que roda o comando

**Persistent state:**
- `org-a` — conta de organizador "Ana Organizadora", e-mail `organizador.a@catraca.local`, senha `catraca-org-a`, papel organizador, criada pela seed. Used by: CLI-SEED-01, CLI-README-01, API-ORGAREA-04, UI-LOGIN-02, UI-LOGIN-06, UI-LOGOUT-02, UI-ORGAREA-03, E2E-BOOT-01, E2E-RESTART-01.
- `org-b` — conta de organizador "Bruno Organizador", e-mail `organizador.b@catraca.local`, senha `catraca-org-b`, papel organizador, criada pela seed. Used by: CLI-SEED-01, CLI-README-01, UI-LOGIN-03, E2E-BOOT-01, E2E-RESTART-01.
- `paula` — conta de participante "Paula Participante", e-mail `participante@catraca.local`, senha `catraca-participante`, papel participante, criada pela seed. Used by: CLI-SEED-01, CLI-README-01, API-ORGAREA-02, API-ORGAREA-03, UI-SIGNUP-02, UI-SIGNUP-04, UI-LOGIN-01, UI-LOGIN-04, UI-LOGOUT-01, UI-ORGAREA-02, E2E-BOOT-01, E2E-RESTART-01, E2E-SIGNUP-02.
- `partner-key` — chave de parceiro `catraca-partner-key-dev`, cadastrada pela seed como chave válida. Used by: CLI-SEED-01, CLI-README-01, API-PARTNERKEY-03, E2E-BOOT-01.

**Configuration:**
- `APP_PORT` define a porta do app no host (padrão 3000); `$WEB` = `http://localhost:$APP_PORT` e `$API` = `http://localhost:$APP_PORT/api/partner`
- `DB_PORT` define a porta do Postgres no host (padrão 5432)
- `COMPOSE_PROJECT_NAME` isola containers e volume de cada execução (padrão `catraca`)
- `DATABASE_URL` aponta para `localhost:$DB_PORT` nos comandos executados no host (`npm run db:seed`, consultas de verificação)
- o cookie de sessão se chama `catraca_session`
- o fuso do container do app é `America/Sao_Paulo`

## Quality gates

Cada gate precisa passar para a feature ser considerada pronta.

- **gates** — `npm run gates` — lint, typecheck, testes automatizados do Vitest (unidade e integração contra um Postgres efêmero) e build terminam sem erro, com exit 0.

## Coverage Manifest

| PRD Acceptance Criterion | Covered by |
|---|---|
| (RF01.1) Em um clone limpo, numa pasta vazia, o comando de subida termina sem erro e, sem nenhum outro passo, a vitrine e a API de parceiros respondem nos endereços documentados e as contas da seed entram. | CLI-UP-01, API-HEALTH-01, API-SHOWCASE-01, API-PARTNERKEY-03, E2E-BOOT-01 |
| (RF01.2) Depois do comando de derrubar, nenhum endereço que a subida abriu responde e nada iniciado pela subida continua em execução. | CLI-DOWN-01 |
| (RF01.3, RF01.4) Depois de derrubar, o comando de subida roda de novo sem erro, inclusive na seed, e as credenciais do organizador A, do organizador B e do participante da seed continuam funcionando, sem contas duplicadas. | CLI-UP-02, CLI-SEED-01, E2E-RESTART-01 |
| (RF01.4) As credenciais do organizador A, do organizador B, do participante e a chave de parceiro estão documentadas no README e funcionam como documentadas. | CLI-README-01, UI-LOGIN-01, UI-LOGIN-02, UI-LOGIN-03, API-PARTNERKEY-01, API-PARTNERKEY-02, API-PARTNERKEY-03 |
| (RF01.5) O comando de gates executa testes automatizados e termina com sucesso na branch principal. | CLI-GATES-01 |
| (RF01.6) O `AGENTS.md` da raiz contém os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o arquivo específico da ferramenta de agente aponta para ele. | CLI-AGENTS-01, CLI-AGENTS-02 |
| (RF01.7) Um visitante cria conta com nome, e-mail novo e senha de 8 caracteres e passa a estar logado como participante. | UI-SIGNUP-01, E2E-SIGNUP-01 |
| (RF01.7) Cadastro com e-mail já existente é rejeitado e nenhuma conta nova é criada; cadastro com senha de 7 caracteres é rejeitado. | UI-SIGNUP-02, UI-SIGNUP-03, UI-SIGNUP-04, E2E-SIGNUP-02 |
| (RF01.8) Participante e organizador da seed entram com e-mail e senha e saem; após sair, voltam a ser visitantes. | UI-LOGIN-01, UI-LOGIN-02, UI-LOGOUT-01, UI-LOGOUT-02 |
| (RF01.8) Entrada com senha errada é rejeitada com mensagem que não indica qual campo está errado. | UI-LOGIN-04, UI-LOGIN-05 |
| (RF01.9) Não existe, em nenhuma página, opção de cadastro de organizador; uma conta criada pelo cadastro é sempre de participante. | UI-NOORGSIGNUP-01, UI-SIGNUP-05, E2E-SIGNUP-01 |
| (RF01.10; R13) Visitante e participante logado que abrem o endereço da área de organizador não veem nenhum conteúdo da área; organizador logado vê a área. | API-ORGAREA-01, API-ORGAREA-02, API-ORGAREA-03, API-ORGAREA-04, UI-ORGAREA-01, UI-ORGAREA-02, UI-ORGAREA-03, UI-LOGIN-06 |

## HTTP API

**Verification mode:** Enviar uma requisição HTTP ao serviço em execução; verificar status, headers, body e qualquer efeito persistido direto.

### Health

#### `API-HEALTH-01` — health-check responde com o banco acessível
- given: o produto está no ar após `npm run up`
- when: GET `$WEB/api/health`
- then:
  - status 200
  - body JSON exatamente `{"status":"ok"}`

### Showcase

#### `API-SHOWCASE-01` — vitrine responde sem login
- given: o produto está no ar; a requisição não envia cookie
- when: GET `$WEB/`
- then:
  - status 200
  - `Content-Type` começa com `text/html`
  - o HTML contém o título "Eventos à venda"

### Partner key

**Common given:** o produto está no ar com a seed aplicada.

#### `API-PARTNERKEY-01` — sem header `X-Api-Key` é recusado em todas as rotas
- given: (default)
- when: GET `$API/events`, POST `$API/events/qualquer/purchases` com body `{}` e GET `$API/tickets/qualquer`, cada um sem o header `X-Api-Key`
- then:
  - as três respostas têm status 401
  - o body de cada uma é exatamente `{"error":"unauthorized"}`
  - o `Content-Type` de cada uma começa com `application/json`
- notes: as três requisições formam uma única verificação da mesma regra sobre as três rotas do contrato fixo

#### `API-PARTNERKEY-02` — chave errada é recusada em todas as rotas
- given: (default)
- when: as mesmas três requisições de `API-PARTNERKEY-01`, cada uma com `X-Api-Key: chave-errada`
- then:
  - as três respostas têm status 401
  - o body de cada uma é exatamente `{"error":"unauthorized"}`

#### `API-PARTNERKEY-03` — chave da seed passa pela autenticação
- given: (default), e a chave `partner-key` está documentada no README
- when: as mesmas três requisições de `API-PARTNERKEY-01`, cada uma com `X-Api-Key: catraca-partner-key-dev`
- then:
  - nenhuma das três respostas tem status 401
  - nenhuma das três respostas tem body `{"error":"unauthorized"}`
- notes: enquanto as rotas de parceiro não existem, a resposta esperada é 404 `{"error":"not_found"}`; o que este item cobra é apenas a passagem pela autenticação

### Organizer area access

**Common given:** o produto está no ar com a seed aplicada; as requisições não seguem redirects automaticamente.

#### `API-ORGAREA-01` — visitante é redirecionado para a entrada
- given: (default), e a requisição não envia cookie de sessão
- when: GET `$WEB/organizador`
- then:
  - status 307
  - header `Location` aponta para `/entrar?next=%2Forganizador`
  - o body não contém "Área do organizador"

#### `API-ORGAREA-02` — participante é recusado com 403
- given: (default), e a requisição envia um cookie `catraca_session` válido de `paula`, obtido ao entrar com as credenciais dela
- when: GET `$WEB/organizador`
- then:
  - status 403
  - o body contém "Acesso restrito a organizadores."
  - o body não contém "Área do organizador"

#### `API-ORGAREA-03` — qualquer endereço abaixo da área é protegido
- given: (default)
- when: GET `$WEB/organizador/eventos/evt_inexistente`, uma vez sem cookie e uma vez com o cookie `catraca_session` válido de `paula`
- then:
  - sem cookie: status 307 com `Location` `/entrar?next=%2Forganizador%2Feventos%2Fevt_inexistente`
  - com o cookie de `paula`: status 403 com "Acesso restrito a organizadores." no body

#### `API-ORGAREA-04` — organizador acessa a área
- given: (default), e a requisição envia um cookie `catraca_session` válido de `org-a`
- when: GET `$WEB/organizador`
- then:
  - status 200
  - o body contém "Área do organizador"

## CLI

**Verification mode:** Executar o comando com os argumentos e o ambiente indicados; verificar stdout, stderr, exit code e o estado observável pelos comandos `docker`, `curl` e `psql`.

### Environment lifecycle

#### `CLI-UP-01` — subida a partir de um clone limpo
- given: um clone novo do repositório numa pasta vazia, sem `npm ci` prévio; nenhum container, rede ou volume do `COMPOSE_PROJECT_NAME` usado existe; `APP_PORT` e `DB_PORT` livres
- when: `npm run up`
- then:
  - exit code 0
  - `docker ps` lista os containers `app` e `db` do projeto com estado `healthy`
  - `curl -s -o /dev/null -w "%{http_code}" $WEB/api/health` imprime `200`

#### `CLI-DOWN-01` — derrubar encerra tudo o que a subida iniciou
- given: o produto foi levantado por `npm run up` e está saudável
- when: `npm run down`
- then:
  - exit code 0
  - `docker ps -a --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME` não lista nenhum container
  - `curl` em `$WEB/` falha por conexão recusada
  - a porta `DB_PORT` do host não aceita conexão
  - `docker volume ls --filter label=com.docker.compose.project=$COMPOSE_PROJECT_NAME` não lista nenhum volume

#### `CLI-UP-02` — subir de novo depois de derrubar
- given: o produto foi levantado por `npm run up` e depois derrubado por `npm run down`
- when: `npm run up`
- then:
  - exit code 0
  - `docker logs` do container `app` registra a seed concluída e nenhum erro de migration ou de seed
  - `curl -s -o /dev/null -w "%{http_code}" $WEB/api/health` imprime `200`

### Seed

#### `CLI-SEED-01` — seed roda de novo sobre um banco já semeado
- given: o produto está no ar, já semeado pela subida (contas `org-a`, `org-b`, `paula` e a chave `partner-key` existem)
- when: `npm run db:seed` executado duas vezes seguidas no host, com `DATABASE_URL` apontando para o banco do ambiente
- then:
  - as duas execuções terminam com exit code 0
  - existe exatamente uma conta para cada um dos e-mails `organizador.a@catraca.local`, `organizador.b@catraca.local` e `participante@catraca.local`
  - existe exatamente uma chave de parceiro cadastrada para `catraca-partner-key-dev`
  - as contas de `org-a` e `org-b` têm papel organizador e a de `paula` tem papel participante

### Gates

#### `CLI-GATES-01` — gates roda testes automatizados e passa
- given: um checkout da branch avaliada com as dependências instaladas (`npm ci`) e o Docker acessível; o produto não precisa estar no ar
- when: `npm run gates`
- then:
  - exit code 0
  - a saída mostra a execução de lint, typecheck, Vitest e build
  - o resumo do Vitest informa pelo menos um arquivo de teste executado e zero falhas

### Agent docs

#### `CLI-AGENTS-01` — AGENTS.md na raiz com comandos, regras e mapa
- given: um checkout da branch avaliada
- when: ler o arquivo `AGENTS.md` da raiz do repositório
- then:
  - o arquivo existe na raiz
  - contém os comandos `npm run up`, `npm run down` e `npm run gates`
  - contém uma seção de regras do projeto
  - contém um mapa dos artefatos que cita `docs/PRD.md`, `docs/prd_progress.json` e as pastas `docs/F<NN>-<nome>/` com spec, plano, contrato e relatórios de avaliação

#### `CLI-AGENTS-02` — o arquivo da ferramenta de agente aponta para o AGENTS.md
- given: um checkout da branch avaliada
- when: ler o arquivo `CLAUDE.md` da raiz do repositório
- then:
  - o arquivo contém uma referência explícita ao `AGENTS.md` como porta de entrada, antes da primeira seção `##`

### Readme

#### `CLI-README-01` — credenciais e endereços documentados
- given: um checkout da branch avaliada
- when: ler o arquivo `README.md` da raiz do repositório
- then:
  - contém o e-mail e a senha de `org-a`, de `org-b` e de `paula`, cada um identificado pelo papel (organizador A, organizador B, participante)
  - contém a chave de parceiro `catraca-partner-key-dev`
  - contém os endereços do produto ($WEB) e da API de parceiros ($API)
  - contém os comandos de subir, derrubar e gates

## UI

**Verification mode:** Renderizar a superfície no navegador, conduzi-la com entradas de usuário (cliques, digitação); verificar o estado observável da página (texto visível, campos, navegação).

### Sign up

**Common given:** visitante (sem sessão) na página `/criar-conta`; não existe conta com o e-mail `carla@example.com`.

#### `UI-SIGNUP-01` — cadastro válido entra logado como participante
- given: (default)
- when: preencher Nome "Carla Teste", E-mail "carla@example.com", Senha "12345678" e clicar em "Criar conta"
- then:
  - a página navega para `/`
  - o cabeçalho mostra "Olá, Carla Teste"
  - o cabeçalho mostra os itens "Meus ingressos" e "Sair"
  - o cabeçalho não mostra "Entrar" nem "Criar conta"

#### `UI-SIGNUP-02` — e-mail já cadastrado é rejeitado
- given: (default), e a conta `paula` existe
- when: preencher Nome "Outra Pessoa", E-mail "participante@catraca.local", Senha "12345678" e clicar em "Criar conta"
- then:
  - a página continua em `/criar-conta`
  - é exibida a mensagem "Este e-mail já está em uso."
  - o cabeçalho continua mostrando "Entrar" e "Criar conta"

#### `UI-SIGNUP-03` — senha de 7 caracteres é rejeitada
- given: (default)
- when: preencher Nome "Carla Teste", E-mail "carla@example.com", Senha "1234567" e clicar em "Criar conta"
- then:
  - a página continua em `/criar-conta`
  - é exibida a mensagem "A senha precisa ter pelo menos 8 caracteres."
  - o campo Nome continua preenchido com "Carla Teste"
  - o campo E-mail continua preenchido com "carla@example.com"
  - o cabeçalho continua mostrando "Entrar" e "Criar conta"

#### `UI-SIGNUP-04` — e-mail repetido com outra caixa também é rejeitado
- given: (default), e a conta `paula` existe
- when: preencher Nome "Outra Pessoa", E-mail "PARTICIPANTE@catraca.local", Senha "12345678" e clicar em "Criar conta"
- then:
  - a página continua em `/criar-conta`
  - é exibida a mensagem "Este e-mail já está em uso."

#### `UI-SIGNUP-05` — conta criada pelo cadastro não acessa a área de organizador
- given: (default)
- when: concluir o cadastro de "Carla Teste" / "carla@example.com" / "12345678" e, logada, abrir `/organizador`
- then:
  - a página exibe "Acesso restrito a organizadores."
  - a página não exibe "Área do organizador" como título

### No organizer sign up

#### `UI-NOORGSIGNUP-01` — nenhuma opção de cadastro de organizador
- given: visitante (sem sessão)
- when: abrir `/`, `/entrar` e `/criar-conta`
- then:
  - nenhuma das três páginas exibe link, botão ou opção de cadastro de organizador
  - o formulário de `/criar-conta` tem exatamente os campos Nome, E-mail e Senha
  - o formulário de `/criar-conta` não tem campo ou opção para escolher papel

### Login

**Common given:** visitante (sem sessão) na página `/entrar`.

#### `UI-LOGIN-01` — participante da seed entra
- given: (default), e a conta `paula` existe
- when: preencher E-mail "participante@catraca.local", Senha "catraca-participante" e clicar em "Entrar"
- then:
  - a página navega para `/`
  - o cabeçalho mostra "Olá, Paula Participante"
  - o cabeçalho mostra "Meus ingressos" e "Sair"

#### `UI-LOGIN-02` — organizador A entra e cai na área de organizador
- given: (default), e a conta `org-a` existe
- when: preencher E-mail "organizador.a@catraca.local", Senha "catraca-org-a" e clicar em "Entrar"
- then:
  - a página navega para `/organizador`
  - a página exibe o título "Área do organizador"
  - o cabeçalho mostra "Olá, Ana Organizadora" e "Sair"

#### `UI-LOGIN-03` — organizador B entra e cai na área de organizador
- given: (default), e a conta `org-b` existe
- when: preencher E-mail "organizador.b@catraca.local", Senha "catraca-org-b" e clicar em "Entrar"
- then:
  - a página navega para `/organizador`
  - a página exibe o título "Área do organizador"
  - o cabeçalho mostra "Olá, Bruno Organizador"

#### `UI-LOGIN-04` — senha errada é rejeitada com mensagem genérica
- given: (default), e a conta `paula` existe
- when: preencher E-mail "participante@catraca.local", Senha "senha-errada" e clicar em "Entrar"
- then:
  - a página continua em `/entrar`
  - é exibida exatamente a mensagem "E-mail ou senha inválidos."
  - a mensagem não menciona isoladamente o e-mail nem a senha como o campo errado
  - o cabeçalho continua mostrando "Entrar" e "Criar conta"

#### `UI-LOGIN-05` — e-mail inexistente recebe a mesma mensagem
- given: (default), e não existe conta com o e-mail "ninguem@example.com"
- when: preencher E-mail "ninguem@example.com", Senha "catraca-participante" e clicar em "Entrar"
- then:
  - a página continua em `/entrar`
  - é exibida exatamente a mensagem "E-mail ou senha inválidos.", idêntica à de `UI-LOGIN-04`

#### `UI-LOGIN-06` — entrada a partir do redirecionamento volta ao endereço pedido
- given: visitante (sem sessão); a conta `org-a` existe
- when: abrir `/organizador`, ser levado à página de entrada, preencher as credenciais de `org-a` e clicar em "Entrar"
- then:
  - a página navega para `/organizador`
  - a página exibe o título "Área do organizador"

### Logout

#### `UI-LOGOUT-01` — participante sai e volta a ser visitante
- given: `paula` está logada
- when: clicar em "Sair" no cabeçalho
- then:
  - a página navega para `/`
  - o cabeçalho mostra "Entrar" e "Criar conta"
  - o cabeçalho não mostra "Sair" nem "Meus ingressos"

#### `UI-LOGOUT-02` — organizador sai e perde o acesso à área
- given: `org-a` está logado, na página `/organizador`
- when: clicar em "Sair" no cabeçalho e, em seguida, abrir `/organizador`
- then:
  - depois de sair, o cabeçalho mostra "Entrar" e "Criar conta"
  - ao abrir `/organizador`, a página exibida é a de entrada (`/entrar`)
  - nenhum conteúdo da área de organizador é exibido

### Organizer area access

#### `UI-ORGAREA-01` — visitante não vê a área
- given: visitante (sem sessão)
- when: abrir `/organizador`
- then:
  - a URL final começa com `/entrar`
  - a página não exibe "Área do organizador"

#### `UI-ORGAREA-02` — participante logado não vê a área
- given: `paula` está logada
- when: abrir `/organizador`
- then:
  - a página exibe "Acesso restrito a organizadores."
  - a página não exibe "Área do organizador" como título

#### `UI-ORGAREA-03` — organizador logado vê a área
- given: `org-a` está logado
- when: abrir `/organizador`
- then:
  - a página exibe o título "Área do organizador"
  - o cabeçalho mostra o item "Área do organizador"

## E2E

**Verification mode:** Executar o sistema completo a partir dos comandos documentados; conduzi-lo como um usuário real faria (terminal e navegador); verificar o comportamento entre as camadas, inclusive o estado persistido.

### Boot

#### `E2E-BOOT-01` — clone limpo, subida e contas prontas
- given: um clone novo do repositório numa pasta vazia, sem `npm ci` prévio, sem containers do projeto; as contas `org-a`, `org-b`, `paula` e a chave `partner-key` documentadas no README
- when: rodar `npm run up` e, sem nenhum outro passo, abrir `$WEB` no navegador, entrar como `org-a`, sair, entrar como `org-b`, sair, entrar como `paula`, e chamar GET `$API/events` com `X-Api-Key: catraca-partner-key-dev`
- then:
  - `npm run up` termina com exit code 0
  - a vitrine abre em `$WEB` com o título "Eventos à venda"
  - as três entradas são aceitas (organizadores em `/organizador`; participante com "Olá, Paula Participante")
  - a chamada à API de parceiros não responde 401

### Restart

#### `E2E-RESTART-01` — derrubar, subir de novo e as credenciais continuam valendo
- given: o produto foi levantado por `npm run up` a partir de um clone limpo
- when: rodar `npm run down`, depois `npm run up`, e então entrar no navegador como `org-a`, `org-b` e `paula`, uma de cada vez
- then:
  - as duas execuções terminam com exit code 0
  - as três entradas são aceitas com as senhas documentadas no README
  - o banco tem exatamente uma conta para cada e-mail da seed

### Sign up

#### `E2E-SIGNUP-01` — conta criada é de participante, persiste e sobrevive ao recarregar
- given: visitante (sem sessão); não existe conta com o e-mail `carla@example.com`
- when: concluir o cadastro em `/criar-conta` com "Carla Teste" / "carla@example.com" / "12345678" e recarregar a página `/`
- then:
  - após recarregar, o cabeçalho continua mostrando "Olá, Carla Teste" e "Sair"
  - o banco tem exatamente uma conta com o e-mail `carla@example.com`
  - essa conta tem papel participante
  - a senha não está armazenada em texto puro (o valor guardado é diferente de "12345678")

#### `E2E-SIGNUP-02` — e-mail repetido não cria conta nova
- given: visitante (sem sessão); a conta `paula` existe
- when: tentar o cadastro em `/criar-conta` com "Outra Pessoa" / "participante@catraca.local" / "12345678"
- then:
  - a interface exibe "Este e-mail já está em uso."
  - o banco continua com exatamente uma conta com o e-mail `participante@catraca.local`
  - o nome dessa conta continua "Paula Participante"
