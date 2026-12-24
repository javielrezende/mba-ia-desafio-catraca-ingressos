# Catraca

Venda de ingressos de eventos com pagamento simulado e check-in na porta. Monolito Next.js +
PostgreSQL, tudo em Docker.

## Como rodar

Pré-requisitos no host: **Docker Engine com Compose v2, Git e Node.js 24 LTS**. Nada mais.

```bash
git clone https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos.git catraca
cd catraca
npm run up      # sobe Postgres + app, aplica migrations e seed; termina quando está saudável
```

Não é preciso rodar `npm ci` antes: a subida acontece inteira dentro dos containers.

| O que | Comando |
|---|---|
| Subir | `npm run up` |
| Derrubar (remove containers, rede e banco) | `npm run down` |
| Gates (lint + typecheck + testes + build) | `npm ci && npm run gates` |
| Testes E2E (com o produto no ar) | `npm ci && npm run test:e2e` |
| Rodar a seed de novo (idempotente) | `DATABASE_URL=postgres://catraca:catraca@localhost:5432/catraca npm run db:seed` |
| Resetar o banco | `DATABASE_URL=postgres://catraca:catraca@localhost:5432/catraca npm run db:reset` |

Portas ocupadas? Troque por variável: `APP_PORT=3100 DB_PORT=5433 npm run up` (e use as mesmas
variáveis no `npm run down`). Para rodar dois ambientes ao mesmo tempo, dê a cada um um
`COMPOSE_PROJECT_NAME` diferente. As variáveis estão descritas em `.env.example`.

## Endereços

Com as portas padrão:

| | Endereço |
|---|---|
| Produto ($WEB) | `http://localhost:3000` |
| API de parceiros ($API) | `http://localhost:3000/api/partner` |
| Health-check | `http://localhost:3000/api/health` |

Com `APP_PORT` definido, troque `3000` pelo valor escolhido.

## Credenciais

Criadas pela seed a cada subida:

| Papel | Nome | E-mail | Senha |
|---|---|---|---|
| Organizador A | Ana Organizadora | `organizador.a@catraca.local` | `catraca-org-a` |
| Organizador B | Bruno Organizador | `organizador.b@catraca.local` | `catraca-org-b` |
| Participante | Paula Participante | `participante@catraca.local` | `catraca-participante` |

Chave de parceiro (header `X-Api-Key` em toda rota de `$API`): **`catraca-partner-key-dev`**

```bash
curl -i -H "X-Api-Key: catraca-partner-key-dev" http://localhost:3000/api/partner/events
```

Organizadores só existem pela seed; o cadastro em `/criar-conta` cria sempre um participante.

A seed também cria eventos de exemplo (datas relativas ao dia da subida): da Ana, "Ensaio da Ana"
(rascunho), "Show da Ana" (publicado), "Festa Suspensa" (cancelado), "Meetup Lotado" (publicado,
2 de 3 vagas ocupadas) e "Sessão Esgotada" (publicado, 1 de 1 vaga ocupada); do Bruno, "Workshop
do Bruno" (publicado). As vagas ocupadas correspondem a ingressos vendidos pelo canal de parceiros
(códigos `SEEDMTA2`, `SEEDMTB3` e `SEEDESG4`). A lista completa está no `AGENTS.md`.

## Vitrine e compra

| Endereço | O que faz |
|---|---|
| `/` | Vitrine pública: eventos publicados, do mais próximo ao mais distante, com data, local, preço e vagas; "Comprar ingresso" ou "Ingressos esgotados" |
| `/eventos/<id>` | Página pública do evento com o formulário de compra (só participante logado; visitante vai para a entrada e volta ao evento) |
| `/meus-ingressos` | Ingressos comprados pela vitrine, com evento, data, valor pago, status e código; recarregue para ver o status novo |

O pagamento é simulado — nenhuma chave é necessária. O resultado depende do final do cartão:

| Cartão | Resultado |
|---|---|
| `4000000000000001` | confirmado em 2–5 s |
| `4000000000000002` | recusado em 2–5 s |
| `4000000000000003` | confirmado em 30–40 s |
| `4000000000000004` | recusado em 30–40 s |
| qualquer outro final | recusado em 2–5 s |

A recusa libera a vaga. `GATEWAY_DELAY_SCALE` (padrão `1`) multiplica os atrasos e só é reduzido
em testes automatizados.

## API de parceiros

Base `$API = http://localhost:$APP_PORT/api/partner`. Toda rota exige o header
`X-Api-Key: catraca-partner-key-dev`; toda resposta é `application/json` com
`Cache-Control: no-store`.

| Método e caminho | Sucesso | Corpo de sucesso |
|---|---|---|
| `GET /events` | 200 | Lista de eventos publicados (data de início crescente), cada um com exatamente `id`, `name`, `startsAt`, `priceCents`, `availableSeats` |
| `POST /events/{eventId}/purchases` | 202 | `{"ticketId":"tkt_…","code":"K7Q2M9XA","status":"pending"}` (responde sem esperar o gateway) |
| `GET /tickets/{ticketId}` | 200 | `{"ticketId":…,"code":…,"eventId":…,"status":…,"checkedIn":false}` (ingresso de qualquer canal) |

`startsAt` é ISO 8601 com segundos e o offset do fuso do app: `2027-01-13T21:00:00-03:00`.
O corpo da compra é `{"buyerEmail":"<e-mail>","cardNumber":"<16 dígitos, sem espaços>"}`; o
final do cartão decide o gateway simulado (tabela acima). A compra pela API nunca é vinculada a
uma conta, mesmo com o e-mail de um participante cadastrado.

```bash
API=http://localhost:3000/api/partner
KEY="X-Api-Key: catraca-partner-key-dev"
curl -s -H "$KEY" $API/events
curl -s -H "$KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}' \
  $API/events/evt_seedapublicado/purchases
curl -s -H "$KEY" $API/tickets/tkt_seedmeetup1
```

Erros (corpo exatamente `{"error":"<código>"}`), na ordem de precedência:

| Ordem | Status | Corpo | Quando |
|---|---|---|---|
| 1 | 401 | `{"error":"unauthorized"}` | Sem `X-Api-Key`, vazio ou chave desconhecida (qualquer rota; antes de tudo) |
| 2 | 422 | `{"error":"invalid_request"}` | Compra com corpo inválido: JSON mal formado, campo faltando, e-mail mal formado, cartão fora de 16 dígitos |
| 3 | 404 | `{"error":"event_not_available"}` | Compra para evento inexistente, em rascunho ou cancelado |
| 4 | 409 | `{"error":"sold_out"}` | Compra para evento publicado sem vaga |
| — | 404 | `{"error":"ticket_not_found"}` | Consulta de ingresso inexistente |
| — | 404 | `{"error":"not_found"}` | Caminho desconhecido sob `/api/partner/` |
| — | 500 | `{"error":"internal_error"}` | Falha inesperada |

## Área do organizador

| Endereço | O que faz |
|---|---|
| `/organizador` | Lista dos próprios eventos (nome, data, status) e o botão "Novo evento" |
| `/organizador/eventos/novo` | Criação; todo evento nasce como rascunho |
| `/organizador/eventos/<id>` | Gestão: resumo, edição, publicar (rascunho), cancelar com confirmação (publicado), check-in e painel |

## Check-in

Na página de gestão do evento, a seção "Check-in" tem o campo "Código do ingresso" e o botão "Fazer
check-in" (disponível em qualquer status do evento, inclusive cancelado). O código é aceito em
minúsculas e com espaços nas pontas. A mensagem exibida é a da primeira situação verdadeira:

| Situação | Mensagem |
|---|---|
| Não há ingresso com esse código neste evento | Ingresso inválido para este evento |
| O evento está cancelado | Evento cancelado |
| O ingresso não está confirmado (pendente, recusado…) | Ingresso não confirmado |
| O ingresso já passou pelo check-in | Ingresso já utilizado |
| Senão | Entrada liberada |

Depois de cada envio o campo fica vazio e com o foco, pronto para o próximo código. Só o
organizador dono faz check-in; vale para ingressos da vitrine e dos parceiros. A seed devolve os
ingressos de exemplo sem check-in a cada execução.

## Painel do evento

Na página de gestão do evento, a seção "Painel" mostra seis números, só para o organizador dono e em
qualquer status do evento. Vendas da vitrine e da API de parceiros contam igual. Para ver números
novos, recarregue a página.

| Número | Definição |
|---|---|
| Confirmados | Ingressos confirmados, com ou sem check-in |
| Pendentes | Ingressos aguardando a resposta do pagamento |
| Check-ins | Ingressos confirmados que já passaram pelo check-in ("Entrada liberada") |
| Vagas disponíveis | Lotação − confirmados − pendentes (nunca negativa); 0 em evento cancelado; em rascunho, a lotação |
| Receita | Soma do valor pago em cada compra dos ingressos confirmados (não o preço atual do evento), ex.: "R$ 350,00" |
| Estornados | Ingressos estornados pelo cancelamento do evento |

Ingressos recusados e cancelados não aparecem em nenhum número e nunca somam na Receita.

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| Brief e enunciado | `docs/brief.md`, `docs/enunciado.md` |
| PRD | `docs/PRD.md` |
| Estado das features | `docs/prd_progress.json` |
| Spec, plano e contrato por feature | `docs/F<NN>-<nome>/spec.md`, `plan.md`, `contract.md` |
| Relatórios de avaliação | `docs/F<NN>-<nome>/eval-report-<ts>.md` (o mais recente é o veredito vigente; o caminho dele está no `report_path` do `prd_progress.json`) |
| Journals de orquestração | `docs/F<NN>-<nome>/orchestration-<ts>.md` (ciclos de implementação, avaliação e correção de cada execução) |
| Relatório de aceite | [`docs/aceite/relatorio-aceite-2026-12-14.md`](docs/aceite/relatorio-aceite-2026-12-14.md) (Fluxo do avaliador, passos 1 a 18, de ponta a ponta na `main`) |
| Instruções para agentes | `AGENTS.md` (porta de entrada) e `CLAUDE.md` |
| Código | `src/` (páginas em `src/app`, domínio em `src/server`, banco em `src/db`) |
| Testes | `tests/unit`, `tests/integration`, `tests/e2e` |

### Pasta de cada feature

Cada pasta tem `spec.md`, `plan.md`, `contract.md`, os relatórios de avaliação e os journals.

| Feature | Wave | Pasta | PR |
|---|---|---|---|
| F01 Fundação e contas | 1 | [`docs/F01-fundacao-e-contas/`](docs/F01-fundacao-e-contas/) | [#3](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/3) |
| F02 Eventos do organizador | 2 | [`docs/F02-eventos-do-organizador/`](docs/F02-eventos-do-organizador/) | [#5](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/5) |
| F03 Vitrine e compra | 3 | [`docs/F03-vitrine-e-compra/`](docs/F03-vitrine-e-compra/) | [#6](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/6) |
| F04 API de parceiros | 4 (paralela) | [`docs/F04-api-de-parceiros/`](docs/F04-api-de-parceiros/) | [#8](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/8) |
| F05 Check-in | 4 (paralela) | [`docs/F05-check-in/`](docs/F05-check-in/) | [#10](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/10) |
| F06 Efeitos do cancelamento nos ingressos | 4 (paralela) | [`docs/F06-efeitos-do-cancelamento-nos-ingressos/`](docs/F06-efeitos-do-cancelamento-nos-ingressos/) | [#9](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/9) |
| F07 Painel do evento | 5 | [`docs/F07-painel-do-evento/`](docs/F07-painel-do-evento/) | [#12](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/12) |

### Wave paralela

A wave 4 (F04, F05 e F06) foi implementada ao mesmo tempo, cada feature na sua branch, na sua
worktree git e na sua janela tmux, pelo `implement-and-evaluate-tmux`. Os três PRs estão mergeados:

- [#8 — F04 API de parceiros](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/8) (`feat/F04-api-de-parceiros`)
- [#9 — F06 Efeitos do cancelamento nos ingressos](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/9) (`feat/F06-efeitos-do-cancelamento-nos-ingressos`)
- [#10 — F05 Check-in](https://github.com/javielrezende/mba-ia-desafio-catraca-ingressos/pull/10) (`feat/F05-check-in`)

O primeiro commit de cada um (03:05–03:06 UTC de 14/12/2026) é anterior ao último commit dos
outros dois. F05 e F06 foram reavaliadas depois de integrar a `main` com o PR que entrou antes,
e os relatórios mais recentes delas são dessas reavaliações.

## Decisões

- **Stack:** TypeScript strict, Next.js 16 (App Router) como monolito — telas server-rendered e
  route handlers da API de parceiros no mesmo app; PostgreSQL 16 + Drizzle ORM com migrations
  versionadas; Vitest (unidade e integração contra Postgres efêmero via Testcontainers) e
  Playwright (E2E). Por quê:
  - **Um monolito Next.js** atende os três públicos (vitrine, área do organizador e API de
    parceiros) num só processo e numa só imagem. A subida fica em um comando, e a compra da
    vitrine e a da API usam o mesmo serviço, então contam igual para lotação, painel, check-in e
    cancelamento.
  - **PostgreSQL** garante a R07 no próprio banco: um `UPDATE` condicional atômico com a
    restrição `reserved <= capacity` impede vender acima da lotação sob compras simultâneas, sem
    lock explícito nem fila.
  - **O worker do gateway no processo do app** (iniciado pelo `instrumentation.ts`) resolve as
    respostas assíncronas lendo a fila no banco, sem serviço extra para subir ou derrubar.
  - **Drizzle com migrations versionadas**, aplicadas na subida, deixa o esquema reproduzível a
    partir de um clone limpo.
  - **TypeScript strict de ponta a ponta** (telas, API, domínio e testes) dá uma linguagem só e
    pega erros no `typecheck` dos gates, antes da avaliação.
  - **Vitest com Testcontainers e Playwright**: os gates rodam com um Postgres descartável, sem
    banco pré-configurado, e o E2E roda na imagem oficial do Playwright, sem Chromium no host.
- **Ambiente:** Docker Compose com dois serviços (`db`, `app`); o container do app aplica as
  migrations e a seed antes de iniciar, e o `--wait` só libera quando os health-checks passam.
- **Contas e sessão:** sessão própria no banco (cookie `catraca_session`, HttpOnly, 7 dias; o banco
  guarda só o hash do token) e senhas com bcrypt. Sair apaga a sessão de fato.
- **Proteção de acesso:** guardas centralizadas no `src/proxy.ts` — a área de organizador redireciona
  visitantes para a entrada e responde 403 a participantes; a API de parceiros exige `X-Api-Key`.
- **Fuso:** `America/Sao_Paulo`. Datas exibidas como `15/01/2027 20:00`; preços como `R$ 100,00`
  (preço guardado em centavos).
- **Eventos:** rascunho → publicado → cancelado, sem volta. Só eventos publicados estão à venda. A
  página de gestão só abre para o dono; outro organizador recebe "Evento não encontrado." (404),
  sem saber se o evento existe. Editar, publicar e cancelar são atualizações condicionais únicas no
  banco (dono e estado no `WHERE`), então uma aba antiga ou um envio forçado não altera um evento
  cancelado ou de outro organizador.
- **Vagas ocupadas:** contador `reserved` no próprio evento, com garantia do banco
  `reserved <= capacity`. A lotação nunca pode ser editada para menos que as vagas ocupadas; a
  partir da F03, as compras movem esse contador.
- **Lotação sob concorrência:** a compra reserva a vaga com um único `UPDATE` condicional
  (`reserved < capacity` no `WHERE`) e cria o ingresso na mesma transação; sem linha atualizada, a
  resposta é "Ingressos esgotados". Nunca "ler, conferir e gravar".
- **Gateway simulado:** o resultado e o momento da resposta são sorteados e gravados na compra; um
  worker no processo do app aplica a resposta quando ela vence, só sobre ingressos ainda
  `pending`. Só o final do cartão é guardado.
- **Código do ingresso:** 8 caracteres sem `0`, `O`, `1` e `I`, únicos no banco.
- **Check-in:** o momento do check-in fica no próprio ingresso (`tickets.checked_in_at`; nulo = sem
  check-in) e o status do ingresso não muda. "Entrada liberada" é decidida e gravada num único
  `UPDATE` condicional (dono, evento publicado, ingresso do evento, confirmado e sem check-in), então
  duas leituras simultâneas do mesmo código liberam uma entrada só e um evento cancelado nunca deixa
  entrar. Recusas não gravam nada; uma leitura posterior escolhe a mensagem na ordem acima.
- **Sair:** o botão "Sair" do cabeçalho envia um POST para `/sair`, fora da área protegida; a guarda
  da área de organizador responde 403 a qualquer envio de participante.
- **Cancelamento do evento e ingressos:** ao confirmar o cancelamento, na mesma operação, todo
  ingresso confirmado passa a "estornado" e todo pendente passa a "cancelado", de qualquer canal de
  venda (vitrine ou parceiros); ingressos recusados continuam "recusados" e as vagas ocupadas vão a
  zero. Uma resposta do gateway que chegue depois não muda mais nada: estornado e cancelado são
  definitivos. "Estornado" é um status do ingresso — não há cobrança real a devolver (gateway
  simulado). O participante vê o status novo ao recarregar "Meus ingressos".
- **API de parceiros:** a compra pela API usa o mesmo serviço de compra da vitrine (mesma reserva
  atômica, mesmo gateway simulado); o corpo é validado antes de qualquer leitura do evento, e os
  erros seguem a precedência chave → corpo → evento → vaga. `startsAt` sai com o offset do fuso do
  app, como no exemplo do contrato fixo.
- **Avaliação isolada do implementador:** cada feature passa pelo pipeline em `.claude/skills/`
  (`implement-and-evaluate`). O implementador (`implement-feature`) e o corretor (`fix-runner`)
  nunca dão o veredito. Quem decide é o `evaluator`, que roda em cada ciclo como um subagente
  novo, com contexto vazio, sem ter participado da implementação nem das correções. Ele lê só o
  `contract.md`, a documentação e o código, sobe o produto num ambiente próprio
  (`COMPOSE_PROJECT_NAME` e portas livres alocadas na hora), exercita cada item do contrato pelo
  navegador, pela API e pelo banco, e grava um `eval-report-<ts>.md` novo com commit avaliado,
  ferramenta, modelo, contexto do avaliador e veredito por item com evidência. Os relatórios
  nunca são editados: um veredito novo é sempre um arquivo novo, num commit próprio. Um contrato
  não honrado volta para o `fix-runner`, e uma nova avaliação limpa é exigida antes do PR.
- Demais decisões são registradas pelas features que as implementam.
