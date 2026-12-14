# Implementation Plan: Painel do evento

**Prerequisites:**
- F02, F03, F04, F05 e F06 mergeadas na `main`: página de gestão com a região do painel reservada e acesso restrito ao dono, ingressos dos dois canais com o valor pago em cada compra, registro de check-in no ingresso e passagem dos ingressos a estornado/cancelado no cancelamento.
- Ferramentas: as mesmas das F01–F06 (Node.js 24 LTS, Docker com Compose v2, Next.js 16, Drizzle ORM, Vitest com Testcontainers, Playwright); nenhuma dependência nova.
- Environment variables: `APP_PORT`, `DB_PORT`, `COMPOSE_PROJECT_NAME`, `DATABASE_URL` (comandos no host) e `GATEWAY_DELAY_SCALE` (padrão 1; só os testes automatizados reduzem).
- Arquivos de configuração: nenhum novo; nenhuma migration (spec §4 A-08).

### Phase 1: Leitura do painel

**1. Regra de vagas do painel** - Crie a regra de Vagas disponíveis do painel conforme R05 literal, com zero em evento cancelado e sem valor negativo, separada do cálculo da vitrine, que não muda (spec §2 BR-04 e §4).

**2. Serviço do painel** - Implemente a leitura dos seis números numa única consulta agregada sobre os ingressos do evento, escopada pelo organizador dono e sem distinguir canal (spec §2 BR-01 a BR-08 e §7).

### Phase 2: Painel na página de gestão

**3. Componente do painel** - Crie a apresentação dos seis números com os rótulos do PRD, na ordem fixada, com a Receita em reais e um identificador estável por valor (spec §4 A-02, A-03, A-09 e §6).

**4. Página de gestão** - Faça a página de gestão buscar o painel depois da checagem de dono e trocar a região reservada pelo componente, em qualquer status do evento (spec §2 BR-09, BR-10 e §8).

**5. Estilo** - Dê ao painel a grade de números no padrão visual dos cartões da página de gestão, legível em telas estreitas (spec §5).

### Phase 3: Documentação

**6. AGENTS.md e README** - Documente onde fica o painel e a definição exata de cada um dos seis números, incluindo a regra de vagas em rascunho e cancelado (spec §2 e §4).
