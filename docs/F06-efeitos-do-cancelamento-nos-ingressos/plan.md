# Implementation Plan: Efeitos do cancelamento nos ingressos

**Prerequisites:**
- F02 e F03 mergeadas na `main`: cancelamento do evento pela página de gestão (`cancelEvent` e a ação "Confirmar cancelamento"), tabela `tickets` com o contador `events.reserved`, o serviço de compra dos dois canais, o worker do gateway simulado iniciado pelo `instrumentation.ts` e "Meus ingressos" com os rótulos de status.
- Ferramentas: as mesmas da F01–F03 (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host) e `GATEWAY_DELAY_SCALE` no modo padrão (não definida ou `1`).
- Arquivos de configuração: nenhum novo; nenhuma migration.

### Phase 1: Passagem dos ingressos no cancelamento

**1. Módulo de efeitos do cancelamento** - Crie o módulo que passa os ingressos de um evento cancelado, confirmados a estornados e pendentes a cancelados, numa única instrução que serve aos dois canais e não toca recusados, devolvendo as contagens (spec §2 BR-02–BR-04 e §5).

**2. Cancelamento transacional** - Faça o cancelamento do evento rodar numa transação que grava o evento como cancelado, zera as vagas ocupadas e aplica a passagem dos ingressos, mantendo as recusas da F02 sem nenhum efeito nos ingressos e devolvendo as contagens no sucesso (spec §2 BR-01, BR-06, BR-07 e §6).

### Phase 2: Defesa contra resíduos e respostas tardias

**3. Varredor de eventos cancelados** - Acrescente ao módulo o varredor que corrige qualquer ingresso pendente ou confirmado de evento já cancelado e zera as vagas ocupadas desses eventos (spec §2 BR-08).

**4. Ciclo do worker** - Inclua o varredor no ciclo periódico do worker do gateway, depois da resolução dos pagamentos vencidos, com o mesmo tratamento de falha, sem alterar a resolução condicional que já ignora ingressos fora de pendente (spec §2 BR-05, BR-08 e §8).

### Phase 3: Documentação

**5. AGENTS.md e README** - Registre o que acontece com os ingressos quando um evento é cancelado, a forma única da passagem e a regra de que toda escrita em ingressos é condicionada ao status de origem (spec §5, "Testes e documentação").
