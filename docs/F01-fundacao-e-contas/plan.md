# Implementation Plan: Fundação e contas

**Prerequisites:**
- No host: Linux ou macOS (ou WSL), Docker Engine com Compose v2, Git e Node.js 24 LTS — nada além disso (DEP02).
- Environment variables: `APP_PORT` (padrão 3000), `DB_PORT` (padrão 5432), `COMPOSE_PROJECT_NAME` (padrão `catraca`), `DATABASE_URL` (comandos no host), `TZ=America/Sao_Paulo` (no container), `GATEWAY_DELAY_SCALE` (declarada para as features seguintes).
- Arquivos de configuração: `docker-compose.yml`, `Dockerfile`, `drizzle.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.env.example` — ver spec §5.

### Phase 1: Scaffolding e banco

**1. Projeto Next.js e ferramentas** - Inicialize o monolito Next.js com TypeScript strict, ESLint, a estrutura de pastas e os scripts npm descritos na spec §5. Inclua as convenções transversais (IDs, fuso, validação) que as features seguintes vão herdar.

**2. Camada de banco** - Defina o schema das contas, sessões e chaves de parceiro, gere a primeira migration versionada e crie o client e o comando de migração (spec §7).

**3. Seed e reset** - Implemente a seed idempotente com o organizador A, o organizador B, o participante e a chave de parceiro, e o comando de reset que limpa as tabelas e semeia de novo (spec §4, A-04 e A-11).

### Phase 2: Harness de ambiente

**4. Imagem e inicialização do app** - Crie a imagem do app e o entrypoint que aplica migrations e seed antes de iniciar o servidor, encerrando o container se qualquer etapa falhar (spec §4 e §8).

**5. Compose e comandos de subir e derrubar** - Declare os serviços de banco e app com portas por variável, health-checks e isolamento por nome de projeto, e ligue `npm run up` e `npm run down` a eles (spec §5).

**6. Health-check** - Exponha o endpoint de saúde que confirma o acesso ao banco e que o Compose usa para declarar o app pronto (spec §6).

**7. Comando de gates** - Ligue `npm run gates` a lint, typecheck, Vitest e build, com o banco efêmero de Testcontainers provisionado automaticamente, para que o comando passe a partir de um clone limpo (spec §4).

### Phase 3: Contas e sessões

**8. Senhas, usuários e sessões** - Implemente o hash de senha, a criação de participante com e-mail único e as sessões persistidas com os helpers de usuário atual e de exigência de papel (spec §5 e §7).

**9. Cadastro, entrada e saída** - Construa as páginas de criar conta e entrar e a ação de sair, com as mensagens definidas e o redirecionamento por papel (spec §2 e §6).

**10. Layout, cabeçalho e esqueletos** - Monte o layout raiz com o cabeçalho por perfil e os esqueletos da vitrine, de "Meus ingressos" e da área de organizador que as features seguintes preenchem (spec §5).

### Phase 4: Proteção de acesso e documentação

**11. Guarda da área de organizador** - Proteja todo endereço da área de organizador no proxy, redirecionando o visitante para a entrada e recusando o participante com 403, e reforce a checagem nas páginas da área (spec §2, BR-12).

**12. Guarda da API de parceiros** - Valide a chave de parceiro em todo endereço da API de parceiros e entregue o fallback 404 para rotas ainda inexistentes, deixando o encaixe pronto para a F04 (spec §2, BR-13 e BR-14).

**13. AGENTS.md e ponteiro no CLAUDE.md** - Escreva o documento de entrada dos agentes com os comandos, as regras do projeto e o mapa dos artefatos, e faça o `CLAUDE.md` apontar para ele (spec §5).

**14. README** - Documente como rodar, os endereços, as credenciais da seed e da chave de parceiro, o mapa dos artefatos e as decisões de stack (spec §5).
