# Implementation Plan: Check-in

**Prerequisites:**
- F02 e F03 mergeadas na `main`: página de gestão com a região de check-in reservada, `getEventForOrganizer` escopado pelo dono, cancelamento pela gestão, tabela `tickets` com código único, compra pela vitrine, worker do gateway e ingressos da seed.
- Ferramentas: as mesmas da F01–F03 (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM + drizzle-kit, `zod`, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host) e `GATEWAY_DELAY_SCALE` (padrão 1; só os testes automatizados reduzem).
- Arquivos de configuração: nenhum novo; a migration entra em `src/db/migrations` pelo `drizzle-kit generate`. F04 e F06 rodam em paralelo na mesma wave, então o índice da migration pode precisar ser regenerado na integração (spec §4 A-08).

### Phase 1: Registro de check-in

**1. Coluna de check-in e migration** - Acrescente ao ingresso o momento do check-in, nulo enquanto não houver check-in, e gere a migration versionada (spec §7).

**2. Seed sem check-in** - Faça a seed devolver os ingressos de exemplo sem check-in a cada execução, mantendo o restante do estado declarado (spec §4 A-09).

**3. Mensagens e normalização do código** - Centralize as cinco mensagens de R10 e a mensagem de código vazio, e crie a normalização do código digitado (spec §2 BR-02, BR-03 e §4 A-02, A-05).

**4. Serviço de check-in** - Implemente o check-in como registro condicional único de "Entrada liberada", seguido da classificação das recusas na ordem de R10, sempre escopado pelo organizador dono e válido para ingressos de qualquer canal (spec §2 BR-03 a BR-07 e §8).

### Phase 2: Portaria na página de gestão

**5. Ação de check-in** - Crie a server action que confere o organizador, normaliza o código, chama o serviço e traduz cada resultado na mensagem da spec, recusando o envio de quem não é dono (spec §2 BR-08 e §6).

**6. Formulário de check-in** - Preencha a região reservada da página de gestão com o formulário de check-in, disponível em qualquer status do evento, com o resultado em destaque e o campo pronto para o próximo código (spec §2 BR-01, BR-09, BR-10 e §4 A-03, A-06).

### Phase 3: Documentação

**7. AGENTS.md e README** - Documente onde fica o check-in, as mensagens exibidas, o registro do check-in no ingresso e o fato de a seed devolver os ingressos de exemplo sem check-in (spec §5, "Testes e documentação").
