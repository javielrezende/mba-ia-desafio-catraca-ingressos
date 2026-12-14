# CLAUDE.md — mba-ia-desafio-catraca-ingressos

> **Leia primeiro o [`AGENTS.md`](AGENTS.md)**, que é a porta de entrada do projeto: comandos de
> subir, derrubar e gates, regras do projeto e mapa dos artefatos. Este arquivo complementa o
> `AGENTS.md` com o que é específico do Claude Code e do pipeline agêntico.

## Pipeline agêntico

Este projeto usa o pipeline agêntico derivado do plugin **ia-package**: PRD →
spec/plan/contract → implementação → avaliação → correção → PR/MR.

As skills foram trazidas para dentro do projeto e adaptadas ao desafio: vivem em
`.claude/skills/`, com as referências compartilhadas em `.claude/references/` e os
hooks em `.claude/hooks/` (registrados no `.claude/settings.json`). Invoque-as pelo
nome simples, sem namespace: `/implement-and-evaluate F03`. O plugin original
(<https://github.com/javielrezende/ia-package>) não está habilitado aqui.

---

## Documentação deste projeto

Todo artefato do pipeline vive em `docs/`:

| Artefato | Caminho | Gerado por |
|---|---|---|
| PRD do produto | `docs/PRD.md` | `prd-writer-for-complete-project` |
| Estado das features | `docs/prd_progress.json` | `prd-writer-for-complete-project`, atualizado pelo resto do pipeline |
| Spec + plano + contrato | `docs/<Fxx-nome>/spec.md`, `plan.md` e `contract.md` | `spec-writer` |
| Relatório de avaliação | `docs/<Fxx-nome>/eval-report-<ts>.md` | `evaluator` |
| Screenshots da avaliação | `docs/<Fxx-nome>/eval-screenshots-<ts>/` | `evaluator`, quando a feature tem itens `UI-*`/`E2E-*` |
| Relatório de design | `docs/<Fxx-nome>/design-report-<ts>.md` | `design-review` |
| Screenshots do design review | `docs/<Fxx-nome>/design-screenshots-<ts>/` | `design-review` |
| Journal de orquestração | `docs/<Fxx-nome>/orchestration-<ts>.md` | `implement-and-evaluate` — inclusive dentro de cada worktree, quando a feature roda numa wave |
| Status da wave | `.claude/worktrees/.wave-<run-id>/wave-status.md` | `implement-and-evaluate-tmux`. **Não é versionado**: vive no disco local e some se a pasta for limpa |
| Diretriz de código | `docs/<linguagem>-development-guidelines.md` | `generate-development-guideline` |

Pastas de feature seguem `docs/F01-nome-da-feature/`, com o ID vindo do PRD do produto.

A diretriz de código é um arquivo por linguagem: `docs/go-development-guidelines.md`,
`docs/typescript-development-guidelines.md`.

Os `eval-report-*.md` e os `orchestration-*.md` são histórico imutável com timestamp:
nunca são editados à mão nem sobrescritos, e cada execução gera um arquivo novo.

## Forge

<!-- Onde este projeto hospeda issues e pull/merge requests. Deixe descomentada
     apenas a linha que vale. O pipeline detecta sozinho pelo `git remote` quando
     o host é `github.com` ou tem `gitlab` no nome; esta linha existe para vencer
     a detecção — e é obrigatória em GitLab auto-hospedado num host que não se
     chama `gitlab.*` (é o caso da maioria das instalações corporativas). -->

- Forge: github
<!-- - Forge: gitlab -->

### Acesso ao GitHub nesta máquina

- O `gh` está instalado e autenticado (protocolo git: SSH). Use-o normalmente para
  issues e PRs.
- O remote usa a forma SSH (`git@github.com:<usuario>/<repo>.git`), nunca HTTPS.

Uma única skill não degrada assim: o `implement-and-evaluate-tmux` checa o CLI
antes de despachar a wave e aborta na largada, porque falhar no início custa menos
que descobrir depois de 30 minutos que nenhuma equipe consegue abrir MR. Isso não
faz dele *o* executor do pipeline — ele é apenas a porta de entrada paralela. Ver
**Ordem de trabalho** abaixo.

## Permissões

O pipeline roda sozinho por dezenas de minutos. Se ele parar para pedir aprovação de
um comando, a execução fica esperando — e numa wave paralela, a janela daquela equipe
fica parada até o `team-timeout` matá-la.

A forma recomendada de evitar isso **não** é desligar as permissões, é pré-aprovar o
que o pipeline usa nas listas do `.claude/settings.json` deste projeto, ajustadas à stack.

- `permissions.allow` — os comandos que o pipeline roda o tempo todo (testes, lint,
  build, git, `gh`/`glab`, subir e derrubar serviços). Pré-aprovados, nunca perguntam.
- `permissions.deny` — o que nunca deve rodar, com ou sem agente. **Regras `deny`
  valem em todos os modos de permissão, inclusive `bypassPermissions`.**

Esse arquivo é versionado e vale para todo mundo no projeto. Com ele no lugar, o modo
de permissão padrão já basta para o pipeline rodar sem interrupção.

## Ordem de trabalho

O pipeline é encadeado: cada etapa lê a anterior em vez de reperguntar o que já
está escrito.

```
PRD ──> spec.md + plan.md + contract.md ──> planejamento versionado
                                                       │
        ┌──────────────────────────────────────────────┘
        ▼
  implementação ──> avaliação ⇄ correção ──> PR ──> merge automático
```

O par avaliação ⇄ correção repete até o contrato ser honrado, o retry budget
acabar ou o circuit-breaker disparar. O veredito é do `evaluator`, nunca do
implementador.

**Achados não param o pipeline.** Todo achado da execução — desvio do spec, lacuna
declarada pelo implementador, nota do evaluator, soft-fail, fix de design pendente — fica
descrito no `## Findings` do PR e do journal da execução (`orchestration-<ts>.md`), e o
pipeline segue: abre o PR e mergeia. O que segura a entrega é só o contrato não honrado
(veredito do `evaluator`) ou problema de integração (conflito, check vermelho).

**Merge automático.** Com o veredito `clean` e o PR sem problema de integração, o próprio
`implement-and-evaluate` mergeia o PR na `main` (Step 7.10: merge commit, sem squash, sem
`--admin`, sem apagar a branch) e atualiza a `main` local. Se o PR não estiver mergeável,
ele fica aberto com o motivo no relatório. O override `no merge` desliga o passo.

**Continuar a wave.** Depois do merge de uma feature, siga sem pedir confirmação para a
próxima feature da mesma wave que já tenha o trio commitado na `main`, sempre partindo da
`main` atualizada.

**Quando o planejamento precisa estar commitado antes de executar** depende da porta
de entrada. Nenhuma skill do pipeline commita na branch padrão; neste projeto o
planejamento chega lá **só por PR** (numa branch `docs/<assunto>`), nunca por commit
direto na `main` — ver **Convenções**.

- **Uma feature (`/implement-and-evaluate F03`) — nada precisa ser
  commitado antes.** O próprio orquestrador commita o trio (`spec.md`, `plan.md`,
  `contract.md`) junto com os artefatos de avaliação, e o PR sai com o contrato que
  validou a implementação. Se o PRD ou o `prd_progress.json` ainda não estiverem na
  branch padrão, a execução avisa numa linha e segue.
- **Uma wave (`/implement-and-evaluate-tmux wave 3`) — obrigatório.** Não
  é processo, é git: `git worktree add` materializa a árvore a partir de um commit,
  então arquivo que existe só no disco do checkout principal não aparece dentro da
  worktree, e cada equipe abortaria com "trio ausente". A wave confere isso antes de
  criar a primeira worktree e para, listando o que falta. Depois do merge do PR/MR do
  planejamento, rode `git pull` na branch padrão local antes da wave.

Mesmo na execução de uma feature, commitar o `contract.md` antes vale a pena quando a
feature é de risco alto: o contrato é a especificação que o evaluator vai cobrar, e
revisá-lo antes é o último ponto barato de intervenção humana — depois dele o loop
roda sozinho, e qualquer objeção ao contrato invalida ciclos já gastos.

Em qualquer das duas portas de entrada:

- Não invente requisito que não esteja no PRD — marque como `[NEEDS INPUT]` e pergunte.
- Documentos são escritos em **português (pt-BR)**; apenas títulos de seção e labels
  estruturais ficam em inglês.

## Stack deste projeto

<!-- Substitua pelo que vale no seu caso. É isso que faz o spec-writer gerar
     um plano coerente em vez de um plano genérico. -->

- Linguagem: TypeScript (strict), Node.js LTS. No host só existe Node; todo o resto roda
  em container (Docker Compose).
- Framework web: Next.js (App Router), um monolito: telas server-rendered da vitrine, da área
  do participante e da área do organizador, e route handlers para a API de parceiros
  (contrato fixo em `docs/PRD.md`, `Fixed External Interface`).
- Banco / ORM: PostgreSQL 16 (container) + Drizzle ORM; migrations versionadas com
  `drizzle-kit`, aplicadas na subida.
- Lotação sob concorrência (R07): `UPDATE` condicional atômico numa instrução só, sem lock
  explícito — ex.: `UPDATE events SET reserved = reserved + 1 WHERE id = $1 AND reserved + 1
  <= capacity RETURNING ...`. Nenhuma linha retornada = esgotado ("Ingressos esgotados" na
  vitrine; 409 `{"error":"sold_out"}` na API). Nunca "ler, conferir e gravar" em passos
  separados.
- Gateway simulado (R06, R08, R11): a compra grava o pagamento `pending` e responde na hora;
  um worker no próprio processo do app (iniciado pelo `instrumentation.ts` do Next.js) faz
  polling da fila no banco e resolve cada pagamento quando o atraso sorteado vence, conforme
  o final do cartão. O atraso padrão é o do brief (2–5 s / 30–40 s); `GATEWAY_DELAY_SCALE`
  só o encurta em testes. Resolver um pagamento é um `UPDATE ... WHERE status = 'pending'`,
  então uma resposta que chega depois do cancelamento não altera nada (R11).
- Testes: Vitest (unidade e integração contra o Postgres do container) e Playwright (E2E
  pelo navegador).
- Comando de teste: `npm test` (Vitest); `npm run test:e2e` (Playwright, com o produto no ar).
- Comando de lint: `npm run lint` (ESLint) e `npm run typecheck` (`tsc --noEmit`).
- Comando de gates: `npm run gates` — lint + typecheck + `npm test` + build; precisa passar
  na `main`.

## Ambiente de avaliação

<!-- Preencha isto. O `evaluator` sobe um ambiente efêmero do zero para exercitar
     cada item do contrato, e procura estas respostas nesta ordem: (1) a seção
     Prerequisites do contrato, (2) ESTE ARQUIVO, (3) o spec.md da feature,
     (4) outros contratos, (5) os manifests do projeto, (6) defaults da stack.
     Quando nada responde, ele ABORTA e aponta para cá. Cada linha preenchida
     aqui é uma camada de adivinhação que ele não precisa fazer. -->

> Estes comandos são o **alvo** que a F01 (Fundação e contas) implementa. Até a F01 ser
> mergeada, eles ainda não existem no repositório. Se a F01 mudar algum nome, atualize
> esta seção no mesmo PR.

- Instalar dependências: `npm ci` (no host, só para gates e testes; a subida não depende dele).
- Criar banco efêmero: `COMPOSE_PROJECT_NAME=<nome único> npm run up` — cada nome de projeto
  Compose ganha seu próprio container e volume de Postgres.
- Rodar migrations: automático na subida (`npm run db:migrate` dentro do container do app,
  antes do `next start`); manual: `npm run db:migrate`.
- Semear dados: automático na subida (`npm run db:seed`, idempotente: upsert por e-mail e
  pela chave de parceiro). Cria o organizador A, o organizador B, um participante e a chave
  de parceiro; as credenciais ficam no README e no `AGENTS.md`.
- Subir os serviços: `npm run up` = `docker compose up -d --build --wait` (Postgres + app;
  migrations e seed rodam antes de o app ficar saudável). Funciona a partir de um clone
  limpo, sem `npm ci` antes.
- Health-check: `GET http://localhost:$APP_PORT/api/health` → 200 (o `--wait` já espera o
  healthcheck de cada serviço); Postgres: `pg_isready` no healthcheck do Compose.
- Derrubar os serviços: `npm run down` = `docker compose down -v --remove-orphans`. Depois
  dele, nenhuma porta do produto responde e `docker ps` não mostra container do projeto.
- Resetar o estado entre um item e outro: `npm run db:reset` (trunca as tabelas e roda a
  seed de novo) ou derrubar e subir de novo.
- Onde ficam as fixtures: `src/db/seed.ts` (seed) e `tests/fixtures/` (dados de teste).
- Ferramenta de automação de navegador: Playwright (`npx playwright`, Chromium).
  `npm run test:e2e` roda os testes dentro da imagem oficial `mcr.microsoft.com/playwright`
  (o host não precisa das bibliotecas do Chromium); `npm run test:e2e:local` roda direto no host,
  quando ele tem o Chromium do Playwright instalado.

**Portas: declare a variável, não o número.** O evaluator e o design-review alocam
uma porta livre por serviço a cada execução e a injetam no ambiente efêmero — é o que
permite duas features rodarem em paralelo (a wave do `implement-and-evaluate-tmux`, ou
dois terminais seus) sem que uma bata no serviço da outra e produza veredito falso.
Para isso, cada serviço precisa aceitar a porta por variável de ambiente ou flag.

Liste aqui a variável de cada serviço, não um valor fixo:

| Serviço | Variável / flag que define a porta | Como o serviço é levantado |
|---|---|---|
| app (Next.js + worker do gateway) | `APP_PORT` (porta no host; padrão 3000) | `npm run up` (serviço `app` do Compose) |
| postgres | `DB_PORT` (porta no host; padrão 5432) | `npm run up` (serviço `db` do Compose) |

Se algum serviço tiver porta cravada e não puder ser parametrizado, diga aqui — a
execução registra um soft-fail, usa a porta padrão e avisa que execuções paralelas
daquele serviço vão colidir.

Outras variáveis de ambiente que o ambiente efêmero precisa sobrescrever:

- `COMPOSE_PROJECT_NAME` — isola containers e volumes de execuções paralelas (padrão
  `catraca`). Sem ele, duas worktrees derrubariam o banco uma da outra.
- `DATABASE_URL` — usada pelos testes e comandos rodados no host; aponta para
  `localhost:$DB_PORT`.
- `GATEWAY_DELAY_SCALE` — multiplica os atrasos do gateway simulado (padrão `1`, fiel ao
  brief). **O evaluator não sobrescreve**: os critérios cobram os tempos reais do brief.
  Só os testes automatizados usam valores menores.
- Nenhuma chave de pagamento real existe ou é necessária: o modo padrão é o gateway simulado.

## Convenções

<!-- Só o que um recém-chegado erraria. Nada que já esteja óbvio no código. -->

- **Nunca commitar na `main`.** Toda execução que gera commit acontece numa branch própria,
  criada a partir da `main` atualizada (`git checkout main && git pull` antes), e chega à
  `main` só por PR. Antes de qualquer `git commit`, confira
  `git branch --show-current`: se for `main`, crie a branch primeiro. Vale para código,
  documentos de planejamento (PRD, trio, `PLANO.md`), `CLAUDE.md` e `.claude/`.
  - Planejamento e documentação: `docs/<assunto>` (ex.: `docs/prd`, `docs/spec-wave-4`).
  - Feature: `feat/<pasta da feature>` (ex.: `feat/F01-fundacao-e-contas`) — o
    `implement-and-evaluate` cria essa branch sozinho quando é invocado a partir da `main`,
    antes do primeiro commit, e o `implement-and-evaluate-tmux` cria uma por worktree.
  - Correção avulsa: `fix/<assunto>`.
  - Merge de PR: o Claude pode mergear na `main` o PR que ele mesmo abriu quando não há
    problema de integração (PR mergeável, sem conflito, sem check vermelho ou pendente) —
    com merge commit, nunca com `--admin`, squash ou rebase. Os achados vão descritos no
    `## Findings` do PR e não impedem o merge. Depois do merge:
    `git checkout main && git pull`.
- **Todo trabalho novo parte da `main` atualizada.** Ao começar uma issue, uma wave, uma
  feature, um trio de spec ou qualquer outra frente nova, rode antes
  `git checkout main && git pull` e só então crie a branch (ou as worktrees) a partir dela.
  Nunca comece trabalho novo a partir da branch em que a sessão estiver parada (ex.: uma
  branch `docs/*` ou `feat/*` já mergeada). Vale também para a wave paralela: as worktrees
  saem da `main` recém-atualizada.
  - Exceção: quando o trabalho depende de algo que ainda não chegou à `main` (ex.: correção
    sobre uma branch com PR aberto, ou uma feature que precisa de outra ainda não mergeada),
    parta da branch específica — e diga explicitamente de qual branch partiu e por quê,
    na mensagem ao usuário e na descrição do PR.

## O que não fazer

- Não commitar na `main` (ver **Convenções**): sempre numa branch, integrada por PR.
- Não commitar documento com `[NEEDS INPUT]` ou `TBD` em aberto sem sinalizar
  as pendências na descrição do commit ou do PR.
- Não editar à mão `eval-report-*.md` nem `orchestration-*.md`: são histórico de
  auditoria. Para um veredito novo, rode o `evaluator` de novo — ele grava outro
  arquivo com timestamp.
- Não editar `contract.md`, `spec.md` ou `plan.md` para fazer uma avaliação passar.
  Se a correção exigir mudança no contrato, o trio precisa ser regerado pelo
  `spec-writer` — é revisão de escopo, não conserto.
