# Implementation Plan: API de parceiros

**Prerequisites:**
- F01, F02 e F03 mergeadas na `main`: harness (`npm run up` / `down` / `gates`), chave de parceiro da seed e a guarda de `X-Api-Key` no `src/proxy.ts`, tabela `events` com o contador `reserved`, tabela `tickets`, o serviço de compra `purchaseTicket`, `availableSeats`, `listEventsOnSale` e o worker do gateway simulado.
- Ferramentas: as mesmas das features anteriores (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM + drizzle-kit, `zod`, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host), `TZ=America/Sao_Paulo` e `GATEWAY_DELAY_SCALE` (padrão 1); nenhuma variável nova.
- Arquivos de configuração: nenhum novo; a migration da coluna de check-in entra em `src/db/migrations` pelo `drizzle-kit generate`.

### Phase 1: Base de dados e utilitários

**1. Registro de check-in no ingresso** - Acrescente ao schema dos ingressos a coluna que registra o momento do check-in e gere a migration versionada, seguindo a regra de integração com a outra feature da wave descrita na spec (§4 A-07, §7).

**2. Leitura de um ingresso** - Acrescente ao serviço de ingressos a leitura de um ingresso pelo id, com código, evento, status e o registro de check-in, de qualquer canal (spec §5, `getTicketById`).

**3. Data com offset** - Acrescente ao módulo de datas a formatação do instante no fuso do app com segundos e offset, no formato do exemplo do contrato fixo (spec §2 BR-03).

**4. Validação do corpo da compra** - Acrescente à validação o schema do corpo da compra pela API, com as regras de e-mail e de cartão e a recusa de qualquer forma inválida (spec §2 BR-05, §4 A-04).

### Phase 2: Camada da API

**5. Respostas e erros da API** - Crie o módulo de HTTP da API com a tabela única de códigos de erro, as respostas JSON sem cache e a leitura segura do corpo da requisição (spec §5, `src/server/partner/http.ts`; §2 BR-13).

**6. Casos de uso da API** - Implemente a listagem dos eventos à venda com as cinco chaves, a compra que valida o corpo antes de chamar o serviço de compra da F03 com o canal de parceiros e traduz cada recusa no status fixado, e a consulta de um ingresso (spec §2 BR-02, BR-04, BR-06, BR-07, BR-11 e §6).

### Phase 3: Rotas

**7. Listagem de eventos** - Crie a rota de listagem dos eventos à venda ligada ao caso de uso, sempre dinâmica (spec §6, "Listar eventos à venda").

**8. Compra de um ingresso** - Crie a rota de compra, que lê o corpo, chama o caso de uso e responde com o status e o corpo correspondentes, respeitando a ordem de precedência dos erros (spec §2 BR-06, BR-07; §6, "Comprar um ingresso").

**9. Consulta de um ingresso** - Crie a rota de consulta de um ingresso por id, com a resposta de não encontrado (spec §2 BR-11; §6, "Consultar um ingresso").

**10. Fallback e guarda** - Ajuste o comentário do catch-all de parceiros para refletir que as três rotas reais têm precedência, sem mudar a guarda de chave existente (spec §4 A-08).

### Phase 4: Documentação

**11. AGENTS.md e README** - Documente as três rotas com exemplos de chamada, a tabela de erros com a ordem de precedência, o formato de `startsAt` e o mapa dos arquivos da API de parceiros (spec §5, "Testes e documentação").
