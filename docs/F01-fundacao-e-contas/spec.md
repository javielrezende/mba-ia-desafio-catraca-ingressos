# Spec: Fundação e contas

## 1. Technical Overview

**What.** A F01 monta o monolito Next.js (App Router, TypeScript strict) e todo o harness que as
features seguintes usam: Docker Compose com Postgres 16 e o app, migrations Drizzle e seed
idempotente aplicadas na subida, os comandos `npm run up`, `npm run down` e `npm run gates`, o
`AGENTS.md` e o README. Sobre essa base, entrega as contas: cadastro, entrada e saída do
participante; entrada e saída do organizador (contas só pela seed); sessões persistidas no banco;
e as duas guardas de acesso que todas as features herdam: a da área de organizador (R13) e a da
chave de parceiro em `/api/partner/*`.

**Why.** O repositório está vazio, e as features seguintes (F02–F07) precisam de um ambiente
reproduzível, de contas com papel e de proteção de acesso já resolvidos, para não reimplementarem
infraestrutura nem colidirem em arquivos de scaffolding. As duas guardas ficam centralizadas no
`proxy.ts` do Next.js, de modo que nenhuma rota futura da área de organizador ou da API de
parceiros escape delas por esquecimento. A F01 também entrega os esqueletos que as features
seguintes preenchem: a vitrine em `/` (F03), "Meus ingressos" em `/meus-ingressos` (F03), a área
em `/organizador` (F02) e o fallback 404 da API de parceiros (F04).

**Scope.**

**Included:**
- Scaffolding do projeto: Next.js + TypeScript strict, ESLint, Vitest (com Postgres efêmero via
  Testcontainers), Playwright, estrutura de pastas e convenções de ID, data e validação.
- Harness: `docker-compose.yml` (serviços `db` e `app`), `Dockerfile`, entrypoint que aplica
  migrations e seed antes do `next start`, health-check, `npm run up` / `down` / `gates` /
  `db:migrate` / `db:seed` / `db:reset`, portas por variável (`APP_PORT`, `DB_PORT`) e isolamento
  por `COMPOSE_PROJECT_NAME`.
- Seed idempotente: organizador A, organizador B, participante e chave de parceiro (Provides →
  F02, F03, F04).
- Contas: tabela de usuários com papel (`participant` | `organizer`), cadastro de participante
  (Provides → F03: conta com identificador, nome e e-mail), entrada, saída e sessão.
- Guarda da área de organizador (`/organizador` e tudo abaixo): visitante → `/entrar?next=…`;
  participante → 403 "Acesso restrito a organizadores."; organizador → acesso.
- Guarda da chave de parceiro em `/api/partner/*`: sem chave ou chave inválida → 401
  `{"error":"unauthorized"}`; chave válida → segue para a rota (rota ainda inexistente → 404
  `{"error":"not_found"}`).
- Esqueletos: vitrine (`/`), `/meus-ingressos`, `/organizador`, `/acesso-negado`, cabeçalho com
  menu por papel.
- Documentação: `AGENTS.md` na raiz, ponteiro no `CLAUDE.md` e README (como rodar, endereços,
  credenciais, mapa dos artefatos, decisões).

**Deferred:** nenhum (o PRD não divide a F01 em Core/Full).

**Excluded:**
- Eventos, vitrine populada, compra, gateway, API de parceiros com rotas reais, check-in e painel
  (F02–F07). A F01 entrega só os pontos de encaixe.
- Cadastro de organizador, recuperação de senha e edição de perfil (Out of Scope do PRD).
- Qualquer ambiente além do local.

**Input contracts (Consumes):** nenhum (F01 não tem dependências).

**Output contracts (Provides):**
- Contas da seed com papel: `organizador.a@catraca.local` (organizer), `organizador.b@catraca.local`
  (organizer), `participante@catraca.local` (participant) — usadas por F02 e F03.
- Conta de participante criada pelo cadastro (`id`, `name`, `email`, `role = participant`) — usada
  por F03.
- Chave de parceiro da seed `catraca-partner-key-dev`, validada pela guarda de `/api/partner/*` —
  usada por F04.
- Helpers de sessão `getCurrentUser()`, `requireUser()`, `requireOrganizer()` e
  `requireParticipant()` para páginas e server actions das features seguintes.

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | `npm run up` (= `docker compose up -d --build --wait`) sobe `db` e `app` a partir de um clone limpo, sem `npm ci` antes; migrations e seed rodam antes de o app ficar saudável; o comando só termina com sucesso quando os dois health-checks passam | RF01.1 | Exit 0; `GET /api/health` → 200; contas da seed entram |
| BR-02 | `npm run down` (= `docker compose down -v --remove-orphans`) remove containers, rede e volume do projeto | RF01.2 | `docker ps -a` sem containers do projeto; portas `APP_PORT` e `DB_PORT` recusam conexão |
| BR-03 | A seed faz upsert por e-mail (contas) e por hash da chave (parceiro); rodar duas vezes não cria duplicatas nem falha, e reaplica as senhas documentadas | RF01.3, RF01.4 | `npm run db:seed` duas vezes → exit 0; uma linha por e-mail da seed |
| BR-04 | `npm run gates` = lint + typecheck + `npm test` (Vitest, unidade e integração) + build; termina com exit 0 na `main` | RF01.5 | Exit 0; saída do Vitest com ≥ 1 arquivo de teste e 0 falhas |
| BR-05 | `AGENTS.md` na raiz lista os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; `CLAUDE.md` aponta para ele | RF01.6 | Conteúdo dos arquivos |
| BR-06 | Cadastro exige nome (1–100 caracteres após trim), e-mail válido (normalizado: trim + minúsculas, até 254) e senha de 8 a 72 caracteres; e-mail único sem diferenciar caixa | RF01.7 (A03) | Envios válidos e inválidos do formulário |
| BR-07 | Cadastro bem-sucedido cria a conta com `role = participant`, abre sessão e redireciona para `/` | RF01.7, RF01.9 | Cabeçalho mostra "Meus ingressos" e "Sair"; linha no banco com papel participant |
| BR-08 | Entrada com e-mail + senha corretos abre sessão; organizador vai para `/organizador`, participante para `/` (ou para `next`, se for um caminho interno) | RF01.8 | Navegação após a entrada |
| BR-09 | Entrada com e-mail inexistente ou senha errada responde sempre a mesma mensagem "E-mail ou senha inválidos." | RF01.8 | Mensagem idêntica nos dois casos |
| BR-10 | "Sair" apaga a sessão no banco e o cookie; a pessoa volta para `/` como visitante | RF01.8 | Cabeçalho de visitante; `/organizador` volta a redirecionar |
| BR-11 | Não existe rota, campo nem opção de cadastro de organizador; o formulário de cadastro não aceita papel | RF01.9 | Formulário tem só nome, e-mail e senha |
| BR-12 | Toda requisição a `/organizador` ou abaixo: sem sessão → redirect para `/entrar?next=<caminho>`; sessão de participante → 403 com "Acesso restrito a organizadores." e nenhum conteúdo da área; sessão de organizador → acesso | RF01.10 (R13) | Status e conteúdo da resposta por perfil |
| BR-13 | Toda requisição a `/api/partner/*` sem `X-Api-Key` ou com chave que não está cadastrada → 401 com corpo exato `{"error":"unauthorized"}` | RF01.4 (preparação de RF04.1) | Status e corpo |
| BR-14 | Requisição a `/api/partner/*` com a chave da seed passa pela guarda; rota ainda não implementada → 404 `{"error":"not_found"}` | RF01.1, RF01.4 | Status diferente de 401 |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Subida do ambiente | Quem opera roda `npm run up` num clone limpo | Build da imagem → `db` saudável → entrypoint aplica migrations e seed → `next start` → health-check | Vitrine em `http://localhost:$APP_PORT/`; contas da seed funcionando |
| Cadastro | Visitante clica "Criar conta" no cabeçalho | Preenche nome, e-mail e senha → "Criar conta" | Logado como participante em `/`; menu com "Meus ingressos" e "Sair" |
| Entrada do organizador | Organizador clica "Entrar" | Informa e-mail e senha da seed → "Entrar" | Em `/organizador`, com "Área do organizador" no menu |
| Entrada do participante | Participante clica "Entrar" | Informa e-mail e senha → "Entrar" | Em `/` (ou em `next`), logado |
| Saída | Pessoa logada clica "Sair" | POST da ação de saída | Em `/` como visitante |
| Acesso indevido à área | Visitante ou participante abre `/organizador/...` | Proxy avalia a sessão | Visitante em `/entrar?next=…`; participante vê 403 "Acesso restrito a organizadores." |

## 3. Architecture Impact

Componentes novos (o repositório está vazio):

- `docker-compose.yml`, `Dockerfile`, `scripts/docker-entrypoint.sh` — harness.
- `src/db/*` — schema Drizzle, client, migrations, seed, reset.
- `src/server/auth/*` — senhas, sessões, usuários, ações de cadastro/entrada/saída, guardas.
- `src/server/partner-keys.ts` — validação da chave de parceiro.
- `src/proxy.ts` — guardas de `/organizador/:path*` e `/api/partner/:path*`.
- `src/app/*` — páginas e route handlers.
- `AGENTS.md`, `README.md`, `CLAUDE.md` (ponteiro).

```mermaid
graph TD
    OP["Quem opera: npm run up / down / gates"] --> DC["docker-compose.yml"]
    DC --> DB[("Postgres 16 (serviço db)")]
    DC --> APP["App Next.js (serviço app)"]
    APP --> EP["scripts/docker-entrypoint.sh"]
    EP --> MIG["src/db/migrate.ts"]
    EP --> SEED["src/db/seed.ts"]
    MIG --> DB
    SEED --> DB
    U[Navegador] --> PX["src/proxy.ts"]
    P[Parceiro] --> PX
    PX -->|"/organizador/*"| SES["src/server/auth/session.ts"]
    PX -->|"/api/partner/*"| PK["src/server/partner-keys.ts"]
    SES --> DB
    PK --> DB
    PX --> PAGES["src/app (páginas e route handlers)"]
    PAGES --> ACT["src/server/auth/actions.ts (server actions)"]
    ACT --> USR["src/server/auth/users.ts"]
    ACT --> SES
    USR --> DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Autenticação | Sessão própria no banco: token opaco de 32 bytes aleatórios no cookie `catraca_session` (HttpOnly, SameSite=Lax, Path=/, 7 dias), guardado como SHA-256 na tabela `sessions`; senha com `bcryptjs` (custo 10) | Auth.js Credentials; JWT em cookie | Mais código próprio, em troca de logout que revoga de fato, nenhuma dependência nativa no container e nenhum segredo a configurar |
| Onde ficam as guardas | `src/proxy.ts` (Next.js 16, runtime Node) com matcher `/organizador/:path*` e `/api/partner/:path*`, mais `requireOrganizer()` dentro de páginas e server actions da área (defesa em profundidade) | Checagem só no `layout.tsx` da área | O layout não roda de novo em navegação client-side nem cobre server actions; o proxy cobre qualquer endereço, inclusive os que F02/F05/F07 vão criar |
| Recusa ao participante | Proxy faz `rewrite` para `/acesso-negado` com status 403 | Redirect para uma página de erro | A URL fica a mesma e o status HTTP comprova a recusa; nada da área é renderizado |
| Verificação da API de parceiros na F01 (Preparation Pattern) | F01 entrega a guarda `X-Api-Key` de todo `/api/partner/*` e um catch-all `src/app/api/partner/[...slug]/route.ts` que responde 404 `{"error":"not_found"}`; F04 só adiciona as rotas específicas, que têm precedência sobre o catch-all | Rota extra de ping fora do contrato fixo; deixar a chave toda para a F04 | "A API de parceiros responde" e "a chave funciona" ficam verificáveis só com a F01, sem criar rota que o brief não prevê |
| Chave de parceiro | Tabela `partner_keys` com `key_hash` (SHA-256 hex, único); a seed faz upsert pelo hash; a comparação é por hash | Chave em variável de ambiente | A chave sobrevive ao padrão de seed do resto do produto e permite mais de um parceiro no futuro |
| Banco nos testes | `@testcontainers/postgresql`: o `globalSetup` do Vitest sobe um Postgres 16 descartável em porta aleatória, aplica as migrations e exporta `DATABASE_URL`; derruba no fim | Compose dedicado; banco do `npm run up` | Gates autocontido num clone limpo e sem colisão entre worktrees; exige Docker no host (já previsto em DEP02) |
| Imagem do app | Imagem única `node:24-alpine` com `npm ci` completo (dev deps incluídas) + `next build`; o entrypoint roda `tsx src/db/migrate.ts`, `tsx src/db/seed.ts` e `next start` | Output `standalone` com bundles separados para migrate/seed | Imagem maior, mas um único caminho de execução para migrate/seed no host e no container |
| Migrations em runtime | `drizzle-orm/node-postgres/migrator` sobre a pasta `src/db/migrations` gerada pelo `drizzle-kit generate` | `drizzle-kit migrate` no container | Não depende da CLI do drizzle-kit em runtime; as migrations versionadas são as mesmas |
| Formulários | Server Actions + `useActionState`, com validação por `zod` no servidor | Route handlers JSON + fetch no cliente | Menos superfície HTTP; as mensagens de erro voltam no estado do formulário, preservando os campos |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Gate único `npm run gates` (lint + typecheck + `npm test` + build) | Wrapper já previsto no `CLAUDE.md` | Entrevista |
| A-02 | Rotas em português: `/`, `/entrar`, `/criar-conta`, `/meus-ingressos`, `/organizador`, `/acesso-negado`; página de gestão futura em `/organizador/eventos/[id]` | O PRD não fixa endereços | Entrevista |
| A-03 | Mensagens: "Este e-mail já está em uso." · "A senha precisa ter pelo menos 8 caracteres." · "E-mail ou senha inválidos." · "Acesso restrito a organizadores." (403) | O brief não fixa esses textos | Entrevista |
| A-04 | Credenciais da seed: Ana Organizadora `organizador.a@catraca.local` / `catraca-org-a`; Bruno Organizador `organizador.b@catraca.local` / `catraca-org-b`; Paula Participante `participante@catraca.local` / `catraca-participante`; chave de parceiro `catraca-partner-key-dev` | O PRD pede credenciais documentadas, sem fixar valores | Entrevista |
| A-05 | Versão: Next.js 16.x (estável mais recente), React 19, Node.js 24 LTS (host e imagem), Postgres 16, Drizzle ORM + drizzle-kit, driver `pg` | Stack do `CLAUDE.md` sem versões | Decisão do spec-writer |
| A-06 | IDs são strings `<prefixo>_<16 caracteres base32 minúsculos>` gerados com `crypto` (`usr_`, `ses_`, `pk_`; F02+ seguem com `evt_`, `tkt_`) | O brief pede IDs string em formato livre | Decisão do spec-writer |
| A-07 | Fuso fixo `America/Sao_Paulo` (`TZ` no container); datas em `timestamptz` | O enunciado deixa o fuso à escolha do time | Decisão do spec-writer |
| A-08 | Senha com no máximo 72 caracteres (limite do bcrypt); acima disso: "A senha pode ter no máximo 72 caracteres." | Detalhe técnico não coberto pelo PRD | Decisão do spec-writer |
| A-09 | Após entrar, organizador sem `next` vai para `/organizador` e participante para `/`; `next` só é aceito se começar com `/` e não com `//` | Experience fala em "cai na área de organizador"; proteção contra open redirect | Decisão do spec-writer |
| A-10 | `/meus-ingressos` é só para participante: visitante → `/entrar?next=/meus-ingressos`; organizador → redirect para `/organizador`. O conteúdo é da F03 | A F01 mostra o item de menu "Meus ingressos" (Experience) | Decisão do spec-writer |
| A-11 | O `npm run down` usa `-v`: subir de novo recria o banco do zero e a seed recria as mesmas credenciais; a idempotência da seed sobre um banco já populado é comprovada rodando `npm run db:seed` de novo com o ambiente no ar | `CLAUDE.md` fixa `down -v`; RF01.3 exige seed sem erro e sem duplicar | Decisão do spec-writer |
| A-12 | Os testes E2E (Playwright) não fazem parte do `npm run gates`: exigem o produto no ar e rodam por `npm run test:e2e` | `CLAUDE.md` separa os dois comandos | `CLAUDE.md` |
| A-13 | Nenhum arquivo de fixture estático é necessário na F01; a convenção `tests/fixtures/` (do `CLAUDE.md`) fica criada para as features seguintes | Os itens da F01 usam só contas | Decisão do spec-writer |

**Restrições de produto (PRD Seção 8 e 10):** D03 (organizador só pela seed) → nenhuma rota de
cadastro de organizador; RK04 (não subir na máquina do avaliador) → nada além de Docker, Git e
Node LTS no host, e `npm run up` não depende de `npm ci`.

## 5. Component Overview

**Harness e configuração:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `package.json` | Novo | Scripts e dependências | `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:e2e` (`playwright test`), `gates`, `up`, `down`, `db:generate`, `db:migrate`, `db:seed`, `db:reset` |
| `docker-compose.yml` | Novo | Serviços `db` e `app` | Portas `${DB_PORT:-5432}:5432` e `${APP_PORT:-3000}:3000`; health-checks (`pg_isready`; `wget` em `/api/health`); `app` depende de `db` saudável; volume nomeado do Postgres; `TZ`, `DATABASE_URL`, `GATEWAY_DELAY_SCALE` no `app` |
| `Dockerfile` | Novo | Imagem do app | `node:24-alpine`; `npm ci`; `next build`; `ENTRYPOINT` no script abaixo |
| `scripts/docker-entrypoint.sh` | Novo | Inicialização do container | `set -e`; migrate → seed → `exec next start -p 3000`; falha em qualquer etapa encerra o container |
| `.dockerignore`, `.env.example` | Novo | Higiene do build e documentação das variáveis | `node_modules`, `.next`, `.git` fora do contexto; `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL`, `GATEWAY_DELAY_SCALE` |
| `tsconfig.json`, `next.config.ts`, `eslint.config.mjs` | Novo | Configuração | TS strict, alias `@/*` → `src/*`; ESLint flat config com `eslint-config-next` |
| `drizzle.config.ts` | Novo | drizzle-kit | Schema em `src/db/schema.ts`, saída em `src/db/migrations` |

**Banco:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/db/schema.ts` | Novo | Schema Drizzle | Tabelas `users`, `sessions`, `partner_keys` |
| `src/db/client.ts` | Novo | Conexão | `Pool` do `pg` a partir de `DATABASE_URL`; instância única por processo |
| `src/db/migrate.ts` | Novo | Aplicar migrations | Usa o migrator do Drizzle; exit ≠ 0 em erro |
| `src/db/seed.ts` | Novo | Seed idempotente | Upsert das três contas por e-mail (reaplica nome, papel e hash da senha) e da chave por hash; loga "seed concluída" |
| `src/db/reset.ts` | Novo | `db:reset` | Trunca todas as tabelas da aplicação (`RESTART IDENTITY CASCADE`) e roda a seed |
| `src/db/migrations/*` | Novo | Migrations versionadas | Geradas pelo `drizzle-kit generate` |

**Servidor (domínio):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/lib/ids.ts` | Novo | Geração de IDs | `newId(prefix)` conforme A-06 |
| `src/lib/validation.ts` | Novo | Schemas `zod` | `signUpSchema`, `signInSchema`, normalização de e-mail, mensagens de A-03/A-08 |
| `src/lib/safe-next.ts` | Novo | Sanitizar `next` | Aceita só caminho interno (A-09) |
| `src/server/auth/password.ts` | Novo | Senhas | `hashPassword`, `verifyPassword` (bcryptjs) |
| `src/server/auth/users.ts` | Novo | Contas | `createParticipant` (erro tipado em e-mail duplicado, via violação do índice único), `findUserByEmail` |
| `src/server/auth/session.ts` | Novo | Sessões | `createSession`, `deleteSession`, `getSessionUser(token)`, `getCurrentUser()`, `requireUser()`, `requireOrganizer()`, `requireParticipant()`; constante `SESSION_COOKIE = "catraca_session"` |
| `src/server/auth/actions.ts` | Novo | Server actions | `signUpAction`, `signInAction`, `signOutAction` |
| `src/server/partner-keys.ts` | Novo | Chave de parceiro | `isValidPartnerKey(raw)` por hash SHA-256 |
| `src/proxy.ts` | Novo | Guardas | Matcher `/organizador/:path*` e `/api/partner/:path*`; aplica BR-12 e BR-13 |

**Frontend (App Router):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/app/layout.tsx` | Novo | Layout raiz | `lang="pt-BR"`; renderiza `SiteHeader` |
| `src/components/site-header.tsx` | Novo | Cabeçalho | Marca "Catraca" (link para `/`); visitante: "Entrar", "Criar conta"; participante: "Olá, <nome>", "Meus ingressos", "Sair"; organizador: "Olá, <nome>", "Área do organizador", "Sair" |
| `src/app/page.tsx` | Novo | Vitrine (esqueleto) | Título "Eventos à venda"; lista vazia até a F03 |
| `src/app/entrar/page.tsx` + `sign-in-form.tsx` | Novo | Entrada | Campos E-mail, Senha; botão "Entrar"; link "Criar conta"; preserva `next` |
| `src/app/criar-conta/page.tsx` + `sign-up-form.tsx` | Novo | Cadastro | Campos Nome, E-mail, Senha; botão "Criar conta"; mensagens por campo; mantém nome e e-mail após erro |
| `src/app/meus-ingressos/page.tsx` | Novo | Esqueleto | `requireParticipant()`; título "Meus ingressos" (conteúdo da F03) |
| `src/app/organizador/layout.tsx` + `page.tsx` | Novo | Área de organizador (esqueleto) | `requireOrganizer()`; título "Área do organizador"; lista de eventos virá da F02 |
| `src/app/acesso-negado/page.tsx` | Novo | Recusa | Título "Acesso restrito a organizadores." e link para `/` |
| `src/app/api/health/route.ts` | Novo | Health-check | `SELECT 1`; 200 `{"status":"ok"}` ou 503 `{"status":"unavailable"}` |
| `src/app/api/partner/[...slug]/route.ts` | Novo | Fallback da API de parceiros | Todos os métodos → 404 `{"error":"not_found"}` |

**Documentação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `AGENTS.md` | Novo | Porta de entrada dos agentes | Comandos (up, down, gates, db:*, test:e2e), variáveis de porta, regras do projeto (branches, gates verdes, relatórios imutáveis, stack, R07 atômico), credenciais da seed, mapa dos artefatos |
| `CLAUDE.md` | Modificado | Ponteiro | Linha no topo: "Leia primeiro o `AGENTS.md`", que é a porta de entrada |
| `README.md` | Novo | Entrega | Seções Como rodar · Endereços ($WEB `http://localhost:3000`, $API `http://localhost:3000/api/partner`) · Credenciais · Mapa dos artefatos · Decisões (stack; demais itens completados pelas features seguintes) |

## 6. API Contracts

**Endpoint: Health-check**
- **Method:** GET
- **Path:** `/api/health`
- **Authentication:** nenhuma

| Field | Type | Description |
|-------|------|-------------|
| `status` | `string` | `"ok"` quando o banco responde |

```json
{ "status": "ok" }
```

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `unavailable` | 503 | Banco indisponível |

**Guarda: API de parceiros**
- **Path:** `/api/partner/*` (todas as rotas e métodos, atuais e futuras)
- **Authentication:** header `X-Api-Key`

| Situação | HTTP Status | Body |
|----------|-------------|------|
| Header ausente ou vazio | 401 | `{"error":"unauthorized"}` |
| Chave sem correspondência em `partner_keys` | 401 | `{"error":"unauthorized"}` |
| Chave válida | segue para a rota | — |

**Endpoint: Fallback da API de parceiros**
- **Method:** qualquer
- **Path:** `/api/partner/[...slug]` (rotas não implementadas)
- **Authentication:** `X-Api-Key` (pela guarda)

```json
{ "error": "not_found" }
```

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `unauthorized` | 401 | Sem chave ou chave inválida (guarda) |
| `not_found` | 404 | Rota de parceiro inexistente |

**Guarda: Área de organizador**
- **Path:** `/organizador` e `/organizador/*` (GET e POST, inclusive server actions)

| Sessão | Resposta |
|--------|----------|
| Nenhuma, expirada ou inválida | 307 para `/entrar?next=<caminho original codificado>` |
| Participante | 403, conteúdo de `/acesso-negado` ("Acesso restrito a organizadores.") |
| Organizador | Segue para a página |

**Server actions (entry-points de formulário):**

| Action | Entrada | Sucesso | Erros (estado do formulário) |
|--------|---------|---------|------------------------------|
| `signUpAction` | `name`, `email`, `password` | Cria `users` (participant), cria sessão, `Set-Cookie catraca_session`, redirect `/` | `email`: "Este e-mail já está em uso." · `password`: "A senha precisa ter pelo menos 8 caracteres." / "A senha pode ter no máximo 72 caracteres." · `email`: "Informe um e-mail válido." · `name`: "Informe seu nome." |
| `signInAction` | `email`, `password`, `next?` | Cria sessão, cookie, redirect conforme A-09 | formulário: "E-mail ou senha inválidos." |
| `signOutAction` | — (cookie) | Apaga a linha da sessão, expira o cookie, redirect `/` | — |

## 7. Data Model

**Table: `users`**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | `text` | Não | — | `usr_…` (A-06) |
| `name` | `varchar(100)` | Não | — | Nome exibido |
| `email` | `varchar(254)` | Não | — | Normalizado (trim + minúsculas) |
| `password_hash` | `text` | Não | — | bcrypt |
| `role` | `text` | Não | — | `participant` \| `organizer` |
| `created_at` | `timestamptz` | Não | `now()` | — |

**Table: `sessions`**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | `text` | Não | — | `ses_…` |
| `token_hash` | `char(64)` | Não | — | SHA-256 hex do token do cookie |
| `user_id` | `text` | Não | — | FK `users.id` |
| `expires_at` | `timestamptz` | Não | — | criação + 7 dias |
| `created_at` | `timestamptz` | Não | `now()` | — |

**Table: `partner_keys`**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | `text` | Não | — | `pk_…` |
| `name` | `varchar(100)` | Não | — | Ex.: "Parceiro da seed" |
| `key_hash` | `char(64)` | Não | — | SHA-256 hex da chave |
| `created_at` | `timestamptz` | Não | `now()` | — |

**Indexes:**

| Index Name | Columns | Type | Propósito |
|------------|---------|------|---------|
| `users_email_key` | `email` | unique btree | E-mail único (o valor já é normalizado em minúsculas) |
| `sessions_token_hash_key` | `token_hash` | unique btree | Busca da sessão pelo cookie |
| `sessions_user_id_idx` | `user_id` | btree | Limpeza por usuário |
| `partner_keys_key_hash_key` | `key_hash` | unique btree | Validação da chave e upsert da seed |

**Constraints:**

| Constraint | Type | Definition | Propósito |
|------------|------|------------|---------|
| `users_pkey` | PRIMARY KEY | `id` | — |
| `users_role_check` | CHECK | `role IN ('participant','organizer')` | Só dois papéis |
| `sessions_user_id_fkey` | FOREIGN KEY | `user_id REFERENCES users(id) ON DELETE CASCADE` | Sessão some com a conta |
| `partner_keys_pkey` | PRIMARY KEY | `id` | — |

**Exemplo de Migration:**
```sql
CREATE TABLE users (
  id text PRIMARY KEY,
  name varchar(100) NOT NULL,
  email varchar(254) NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('participant','organizer')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (email);

CREATE TABLE sessions (
  id text PRIMARY KEY,
  token_hash char(64) NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX sessions_token_hash_key ON sessions (token_hash);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE partner_keys (
  id text PRIMARY KEY,
  name varchar(100) NOT NULL,
  key_hash char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX partner_keys_key_hash_key ON partner_keys (key_hash);
```

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| E-mail já cadastrado | Violação de `users_email_key` (sem leitura prévia, à prova de corrida) | Nenhuma conta criada; nome e e-mail preservados no formulário | "Este e-mail já está em uso." no campo E-mail, com link "Entrar" | - |
| Senha com menos de 8 caracteres | `zod` | Nenhuma conta criada; nome e e-mail preservados | "A senha precisa ter pelo menos 8 caracteres." | - |
| Senha com mais de 72 caracteres | `zod` | Idem | "A senha pode ter no máximo 72 caracteres." | - |
| E-mail mal formado ou nome vazio | `zod` | Idem | "Informe um e-mail válido." / "Informe seu nome." | - |
| Credenciais incorretas | Usuário inexistente ou `verifyPassword` falso (sempre roda um bcrypt para tempo constante) | Nenhuma sessão criada | "E-mail ou senha inválidos." | - |
| Visitante na área de organizador | Proxy sem sessão válida | Redirect, nenhum conteúdo da área | Página de entrada com `next` | - |
| Participante na área de organizador | Proxy com sessão de participant | Rewrite 403 | "Acesso restrito a organizadores." | - |
| Cookie de sessão expirado ou adulterado | `getSessionUser` não encontra sessão válida | Tratado como visitante; cookie apagado | Cabeçalho de visitante | - |
| Sem chave ou chave inválida | Proxy | 401 | `{"error":"unauthorized"}` | `unauthorized` |
| Rota de parceiro inexistente | Catch-all | 404 | `{"error":"not_found"}` | `not_found` |
| Banco indisponível no health-check | `SELECT 1` falha | 503; o `--wait` não declara o app saudável | `{"status":"unavailable"}` | `unavailable` |
| Falha em migration ou seed na subida | Exit ≠ 0 no entrypoint | Container encerra; `npm run up` falha com exit ≠ 0 | Log do container `app` | - |
| Porta do host ocupada | Docker recusa o bind | `npm run up` falha | Mensagem do Docker; o README orienta trocar `APP_PORT`/`DB_PORT` | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o produto subindo num clone limpo; o
Fluxo do avaliador (passos 1 e 17) é a validação final do harness.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/setup/global-setup.ts` | Infra | Postgres via Testcontainers + migrations | — |
| `tests/unit/validation.test.ts` | Unit | `src/lib/validation.ts` | 90% |
| `tests/unit/safe-next.test.ts` | Unit | `src/lib/safe-next.ts` | 100% |
| `tests/unit/ids.test.ts` | Unit | `src/lib/ids.ts` | 100% |
| `tests/integration/users.test.ts` | Integration | `src/server/auth/users.ts` + `password.ts` | 90% |
| `tests/integration/session.test.ts` | Integration | `src/server/auth/session.ts` | 90% |
| `tests/integration/seed.test.ts` | Integration | `src/db/seed.ts` | 90% |
| `tests/integration/partner-keys.test.ts` | Integration | `src/server/partner-keys.ts` | 90% |
| `tests/e2e/auth.spec.ts` | E2E (Playwright) | Cadastro, entrada, saída | — |
| `tests/e2e/organizer-area.spec.ts` | E2E (Playwright) | Guarda da área de organizador | — |
| `tests/e2e/partner-guard.spec.ts` | E2E (Playwright, `request`) | Guarda da chave de parceiro e health | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `signUpSchema rejeita senha de 7 caracteres` | Limite inferior | Mensagem "A senha precisa ter pelo menos 8 caracteres." |
| `signUpSchema aceita senha de 8 e normaliza e-mail` | Caminho feliz | E-mail em minúsculas, sem espaços |
| `signUpSchema rejeita senha acima de 72` | Limite do bcrypt | Mensagem de A-08 |
| `safeNext aceita /organizador e rejeita //evil.com e http://…` | Open redirect | Retorna `null` nos inválidos |
| `newId gera prefixo e 16 caracteres únicos` | Formato | Regex e unicidade em 1000 gerações |
| `createParticipant cria papel participant com hash` | Cadastro | `role = participant`; hash ≠ senha; `verifyPassword` verdadeiro |
| `createParticipant rejeita e-mail duplicado ignorando caixa` | Unicidade | Erro tipado; contagem inalterada |
| `createSession + getSessionUser devolve o usuário` | Sessão | Usuário correto; token guardado só como hash |
| `getSessionUser ignora sessão expirada` | Expiração | `null` |
| `deleteSession invalida o token` | Saída | `null` após apagar |
| `seed roda duas vezes sem duplicar` | Idempotência | 3 usuários da seed, 1 chave; papéis corretos |
| `seed reaplica a senha documentada` | Credenciais | `verifyPassword` com as senhas do README |
| `isValidPartnerKey aceita a chave da seed e recusa outra` | Chave | `true` / `false` |
| `e2e: cadastro novo fica logado e sobrevive ao reload` | UI | Menu com "Meus ingressos" e "Sair" após recarregar |
| `e2e: entrada com senha errada mostra mensagem genérica` | UI | "E-mail ou senha inválidos." |
| `e2e: visitante e participante não veem a área` | UI/HTTP | Redirect para `/entrar`; 403 com a mensagem |
| `e2e: guarda de parceiro` | HTTP | 401 com corpo exato; chave da seed ≠ 401 |

O harness (subir, derrubar, subir de novo, seed em banco populado) é exercitado pelos comandos
reais, conforme o `contract.md`; não há teste automatizado que rode Docker Compose dentro do
`npm run gates`.
