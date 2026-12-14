# Implementation Plan: Eventos do organizador

**Prerequisites:**
- F01 mergeada na `main`: harness (`npm run up` / `down` / `gates`), contas da seed, sessão, `requireOrganizer()` e a guarda de `/organizador/*` no `src/proxy.ts`.
- Ferramentas: as mesmas da F01 (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM + drizzle-kit, `zod`, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host) e `TZ=America/Sao_Paulo` no container, como na F01.
- Arquivos de configuração: nenhum novo; a migration nova entra em `src/db/migrations` pelo `drizzle-kit generate`.

### Phase 1: Modelo de eventos

**1. Tabela de eventos e migration** - Acrescente ao schema a tabela de eventos com dono, campos de R01, preço em centavos, estado, contador de vagas ocupadas e os momentos de publicação e cancelamento, com os índices e checks da spec §7, e gere a migration versionada. Inclua a nova tabela na limpeza dos testes de integração.

**2. Dinheiro e data no fuso do app** - Crie os utilitários que convertem o preço digitado em centavos e o formatam como `R$ 100,00`, e que interpretam e exibem a data e hora no fuso `America/Sao_Paulo` (spec §4, decisões "Dinheiro" e "Data e hora").

**3. Validação dos campos do evento** - Defina o schema de entrada do evento com as regras de R01, os limites e as mensagens por campo da spec (§2 BR-01/BR-02 e §4 A-03, A-05, A-06).

### Phase 2: Regras de negócio no servidor

**4. Leitura escopada pelo dono** - Implemente a criação de evento em rascunho, a lista dos eventos de um organizador e a busca de um evento que só devolve resultado ao dono (spec §2 BR-03, BR-05, BR-07).

**5. Edição, publicação e cancelamento condicionais** - Implemente as três escritas como atualizações condicionais únicas, escopadas pelo dono e pelo estado, com a classificação do motivo da recusa sem nova escrita (spec §2 BR-04, BR-08, BR-10, BR-11 e §7).

**6. Server actions** - Ligue criar, editar, publicar e cancelar a server actions que exigem organizador logado, tiram o dono da sessão, validam a entrada e traduzem cada recusa na mensagem definida (spec §6).

### Phase 3: Telas da área de organizador

**7. Lista de eventos** - Substitua o esqueleto da área de organizador pela lista dos próprios eventos, com nome, data, status e link para a gestão, o botão "Novo evento" e o estado vazio (spec §5 e §4 A-08).

**8. Formulário de evento** - Construa o formulário compartilhado de criação e edição, com mensagens por campo, valores preservados após erro e validação feita só no servidor, e a página "Novo evento" que leva à gestão do evento criado (spec §5 e §4 A-11).

**9. Página de gestão** - Monte a página de gestão no endereço próprio do evento, com o resumo, as ações permitidas em cada estado, a resposta "Evento não encontrado." para quem não é dono e as regiões reservadas para o check-in e o painel (spec §2 BR-06, BR-07 e §5).

**10. Publicar e cancelar com confirmação** - Acrescente à página de gestão a publicação do rascunho e o cancelamento em dois passos, com o aviso de irreversibilidade, e a visão somente leitura do evento cancelado (spec §2 BR-10, BR-11 e §4 decisão "Confirmação do cancelamento").

### Phase 4: Documentação

**11. AGENTS.md e README** - Registre no mapa de artefatos e nas decisões do README as rotas da área de organizador, a regra "à venda = publicado" e o contador de vagas ocupadas que a F03 passa a mover (spec §1 Provides).
