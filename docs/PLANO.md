# Plano de entrega — Catraca

Checklist do desafio, do brief ao produto entregue. Legenda: `[x]` feito · `[ ]` a fazer ·
**→ PRÓXIMO** marca o passo seguinte. Atualize este arquivo ao fim de cada etapa.

---

## Fase 0 — Pipeline agêntico (skills)

- [x] Analisar o pipeline `ia-package` contra o enunciado e listar as lacunas
- [x] Trazer as skills para `.claude/skills/`, as referências para `.claude/references/` e os
      hooks para `.claude/hooks/`; desabilitar o plugin no `.claude/settings.json`
- [x] Evaluator: relatório com commit avaliado, ferramenta, modelo, contexto do avaliador e
      evidência obrigatória por item
- [x] PRD writer: critério cross-feature por aresta do grafo (A.7), regras R01–R13 citadas
      (`Source Rule Coverage`), textos literais, `Fixed External Interface`, `Source Documents`,
      riscos renomeados para `RK<NN>`
- [x] Spec writer: nenhum critério descartado em silêncio, critérios de aresta no contrato da
      dona, leitura do brief, asserção de valores exatos
- [x] `AGENTS.md` nas camadas de descoberta do evaluator, fix-runner, design-review e spec-writer
- [x] `CLAUDE.md` apontando para as skills locais
- [ ] Reiniciar a sessão do Claude Code para carregar as skills locais e os hooks
- [ ] (Opcional) `/plugin uninstall ia-package@ia-package` para remover a cópia antiga

## Fase 1 — Ambiente e repositório

- [x] Docker acessível no WSL (`docker version` responde)
- [x] `gh` autenticado, `tmux` instalado, Node LTS disponível
- [x] Salvar o brief do desafio, sem alterações, em `docs/brief.md`
- [ ] **→ PRÓXIMO:** configurar o remote SSH:
      `git remote add origin git@github.com:javielrezende/mba-ia-desafio-catraca-ingressos.git`
- [ ] Refazer o stage (`CLAUDE.md` e `settings.json` mudaram depois do `git add`) e fazer o
      commit inicial na `main`: `.gitignore`, `CLAUDE.md`, `.claude/`, `docs/brief.md`, `docs/PLANO.md`
- [ ] Push da `main` e definir `main` como branch padrão no GitHub
- [ ] Tornar o repositório **público** (hoje está privado) — pode ser só no fim, mas não esqueça

## Fase 2 — PRD

- [ ] Rodar `/prd-writer-for-complete-project Catraca docs/ docs/PRD.md @docs/brief.md`
- [ ] Na entrevista, garantir:
  - [ ] pelo menos 5 features com ID; F01 = fundação (harness), **sozinha na wave 1**
  - [ ] pelo menos uma wave com 2+ features que não sejam de fundação (a wave paralela)
  - [ ] Consumes/Provides, grafo, waves e `Out of Scope`
  - [ ] um critério `EDGE` para cada aresta do grafo (tabela A.7 completa)
  - [ ] R01–R13 citadas (tabela `Source Rule Coverage` sem lacuna)
  - [ ] API de parceiros literal em `Fixed External Interface`; mensagens de check-in e
        "Ingressos esgotados" byte a byte
- [ ] Revisar o PRD contra a seção **Especificação** do enunciado
- [ ] Sugestão de corte em features (ajuste na entrevista):
  - F01 Fundação: harness (subir/derrubar/gates), seed, `AGENTS.md`, autenticação, papéis
  - F02 Eventos do organizador: criar/editar/publicar, página de gestão, isolamento (R01–R04, R13)
  - F03 Compra e gateway simulado: vitrine, compra, lotação sob concorrência, Meus ingressos (R05–R09)
  - F04 API de parceiros (contrato fixo, R02, R05–R08)
  - F05 Check-in (R10)
  - F06 Cancelamento (R11)
  - F07 Painel (R12)
  - Waves possíveis: W1 F01 · W2 F02 · W3 F03 · W4 F04, F05, F06 (paralela) · W5 F07

## Fase 3 — Stack e harness documentados

- [ ] Decidir a stack (só Node no host; o resto em container) e o mecanismo de R07
      (ex.: decremento atômico condicional ou lock na linha do evento)
- [ ] Decidir o gateway simulado: resposta assíncrona, atraso configurável por variável
      só nos testes, modo padrão fiel ao brief (2–5 s / 30–40 s)
- [ ] Preencher no `CLAUDE.md`: `Stack deste projeto` e `Ambiente de avaliação` (com as
      variáveis de porta de cada serviço)
- [ ] Ajustar `permissions.allow` do `.claude/settings.json` à stack (incluir `tmux`, os
      comandos de subir/derrubar/gates)
- [ ] Commitar na `main`

## Fase 4 — Spec, plano e contrato

- [ ] `/spec-writer F01` (com entrevista — fixa as convenções que as outras herdam)
- [ ] Gerar as demais, uma wave por vez (`/spec-writer wave N` para waves com 2+ features)
- [ ] Conferir: todo critério do PRD no `Coverage Manifest`; todo critério cross-feature em
      algum contrato; contrato de F01 cobre subir, derrubar, subir de novo e a seed idempotente;
      contrato de compra cobre a rajada de 30 compras (5×202, 25×409) em duas rodadas
- [ ] Commitar o planejamento na `main` (obrigatório antes da wave paralela)

## Fase 5 — Implementação em waves

- [ ] W1: `/implement-and-evaluate F01` → PR → merge
- [ ] Conferir o harness à mão: clone limpo, subir, derrubar (`docker ps` vazio), subir de novo
- [ ] W2…: `/implement-and-evaluate F0x` por feature, PR e merge a cada uma
- [ ] Wave paralela: `git pull` na `main` e `/implement-and-evaluate-tmux wave N`
- [ ] Mergear os PRs da wave paralela (resolver conflitos) e anotar os links
- [ ] Conferir a prova de paralelismo: o primeiro commit de cada PR é anterior ao último
      commit dos outros
- [ ] Waves restantes

## Fase 6 — Verificação final na main

- [ ] Escrever o script do **Fluxo do avaliador** (passos 1–17) e rodar contra a `main` num clone limpo
- [ ] Rodar a rajada de concorrência (passo 15) várias vezes, em eventos novos
- [ ] Regressão encontrada → correção + **nova** avaliação da feature afetada (relatório novo)
- [ ] `docs/prd_progress.json`: toda feature `done`, `report_path` do relatório mais recente,
      todos os caminhos existem
- [ ] Nenhum `eval-report-*.md` alterado depois do commit que o criou
      (`git log --format="%h %ad" -- <relatório>` mostra um único commit)

## Fase 7 — Entrega

- [ ] `AGENTS.md` com comandos, regras do projeto e mapa dos artefatos; `CLAUDE.md` aponta para ele
- [ ] README: Como rodar · Endereços ($WEB, $API) · Credenciais (org A, org B, participante,
      chave de parceiro) · Mapa dos artefatos + links dos PRs da wave paralela · Decisões
      (stack, R07, gateway assíncrono, isolamento da avaliação)
- [ ] `npm run gates` (ou equivalente) passa na `main`
- [ ] Repositório **público**, tudo na `main`
- [ ] Último ensaio: clone limpo em pasta vazia, seguir o README do zero
