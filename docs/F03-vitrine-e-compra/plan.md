# Implementation Plan: Vitrine e compra

**Prerequisites:**
- F01 e F02 mergeadas na `main`: harness (`npm run up` / `down` / `gates`), contas da seed, sessão com `requireParticipant()`, páginas `/entrar` e `/criar-conta`, tabela `events` com o contador `reserved` e os eventos de exemplo da seed.
- Ferramentas: as mesmas da F01/F02 (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM + drizzle-kit, `zod`, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host), `TZ=America/Sao_Paulo` e `GATEWAY_DELAY_SCALE` (já repassada ao container pelo `docker-compose.yml`, padrão 1).
- Arquivos de configuração: nenhum novo além de `src/instrumentation.ts`; a migration nova entra em `src/db/migrations` pelo `drizzle-kit generate`.

### Phase 1: Modelo de ingressos e seed

**1. Tabela de ingressos e migration** - Acrescente ao schema a tabela de ingressos com código único, evento, canal, comprador, status, valor pago, final do cartão e os dados da resposta do gateway, com os índices e checks da spec §7, e gere a migration versionada. Inclua a nova tabela na limpeza dos testes de integração.

**2. Vagas, código e cartão** - Crie o utilitário de vagas disponíveis e o texto de vagas, o gerador do código do ingresso e a validação do número do cartão com as mensagens da spec (§2 BR-02, BR-04, BR-11 e §4 A-04, A-06).

**3. Seed coerente com os ingressos** - Acrescente o evento esgotado e os ingressos de exemplo à seed, mantendo as vagas ocupadas iguais aos ingressos declarados e devolvendo os eventos de exemplo ao estado declarado a cada execução (spec §4 A-03, A-11).

### Phase 2: Compra e gateway simulado

**4. Leituras da vitrine** - Implemente a lista dos eventos à venda e a busca de um evento à venda pelo id, que não devolve rascunhos nem cancelados (spec §2 BR-01, §4 A-07).

**5. Serviço de compra** - Implemente a compra de um ingresso como reserva atômica seguida da criação do ingresso pendente, com o valor pago igual ao preço vigente e a classificação da recusa sem nova escrita, servindo aos dois canais de venda (spec §2 BR-05, BR-06, BR-13 e §7).

**6. Gateway simulado** - Implemente as regras do gateway por final de cartão, com as janelas de atraso e o fator de escala da spec (§2 BR-09 e §4, decisão "Janelas de atraso").

**7. Worker de resolução** - Implemente a resolução periódica dos pagamentos vencidos, que confirma ou recusa só ingressos ainda pendentes e libera a vaga na recusa, e inicie-a uma única vez com o app pelo gancho de inicialização do Next.js (spec §2 BR-10 e §4, decisão "Worker").

### Phase 3: Telas

**8. Vitrine** - Substitua a vitrine provisória pela lista dos eventos à venda, com data, local, preço, vagas e o botão de compra ou o aviso de esgotado (spec §2 BR-01, BR-07).

**9. Página do evento e compra** - Crie a página pública do evento, com a resposta de não encontrado para eventos fora de venda e o formulário de compra conforme o perfil de quem acessa, ligado à server action que traduz cada recusa na mensagem da spec (spec §2 BR-03, BR-07, BR-08 e §6).

**10. Entrada e cadastro sem perder o evento** - Faça o cadastro aceitar e preservar o destino de retorno, também a partir do link de cadastro da página de entrada (spec §2 BR-14).

**11. Meus ingressos** - Substitua a página provisória pela lista dos ingressos de vitrine do participante logado, com o aviso de compra registrada e os rótulos de status (spec §2 BR-12).

### Phase 4: Documentação

**12. AGENTS.md e README** - Documente as novas rotas, os eventos e ingressos da seed, os cartões do gateway simulado e o papel do fator de escala do atraso (spec §5, "Testes e documentação").
