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
- [x] Reiniciar a sessão do Claude Code para carregar as skills locais e os hooks
- [ ] (Opcional) `/plugin uninstall ia-package@ia-package` para remover a cópia antiga

## Fase 1 — Ambiente e repositório

- [x] Docker acessível no WSL (`docker version` responde)
- [x] `gh` autenticado, `tmux` instalado, Node LTS disponível
- [x] Salvar o brief do desafio, sem alterações, em `docs/brief.md`
- [x] Configurar o remote SSH:
      `git remote add origin git@github.com:javielrezende/mba-ia-desafio-catraca-ingressos.git`
- [x] Refazer o stage (`CLAUDE.md` e `settings.json` mudaram depois do `git add`) e fazer o
      commit inicial na `main`: `.gitignore`, `CLAUDE.md`, `.claude/`, `docs/brief.md`, `docs/PLANO.md`
- [x] Push da `main` e definir `main` como branch padrão no GitHub (commit `4545ea4`)
- [ ] Tornar o repositório **público** (hoje está privado) — pode ser só no fim, mas não esqueça

## Fase 2 — PRD

- [x] Rodar `/prd-writer-for-complete-project Catraca docs/ docs/PRD.md @docs/brief.md`
      (enunciado completo salvo em `docs/enunciado.md` e registrado em `Source Documents`)
- [x] Na entrevista, garantir:
  - [x] pelo menos 5 features com ID; F01 = fundação (harness), **sozinha na wave 1**
  - [x] pelo menos uma wave com 2+ features que não sejam de fundação (W4: F04, F05, F06)
  - [x] Consumes/Provides, grafo, waves e `Out of Scope`
  - [x] um critério `EDGE` para cada aresta do grafo (15 arestas, tabela A.7 completa)
  - [x] R01–R13 citadas (tabela `Source Rule Coverage` sem lacuna)
  - [x] API de parceiros literal em `Fixed External Interface`; mensagens de check-in e
        "Ingressos esgotados" byte a byte
- [x] Revisar o PRD contra a seção **Especificação** do enunciado e levá-lo à `main` por PR
      (Fase 2.5)
- [x] Corte final em features:
  - F01 Fundação e contas: harness (subir/derrubar/gates), seed, `AGENTS.md`, contas, papéis (R13)
  - F02 Eventos do organizador: criar/editar/publicar/**cancelar**, página de gestão, isolamento (R01–R04, R11, R13)
  - F03 Vitrine e compra: vitrine, compra, gateway simulado, lotação, Meus ingressos (R03, R05–R09)
  - F04 API de parceiros (contrato fixo, R02, R05–R09)
  - F05 Check-in (R10)
  - F06 Efeitos do cancelamento nos ingressos (R11)
  - F07 Painel (R12)
  - Waves: W1 F01 · W2 F02 · W3 F03 · W4 F04, F05, F06 (paralela) · W5 F07

## Regra de branches (vale para todas as fases daqui em diante)

Nada é commitado na `main`. Cada execução roda numa branch própria, criada a partir da `main`
atualizada, e chega à `main` só por PR. Quando o PR não tem problema de integração, o próprio
Claude o mergeia (Step 7.10 do `/implement-and-evaluate`); os achados da execução ficam no
`## Findings` do PR e do journal e não seguram o merge. Depois de cada merge:
`git checkout main && git pull`. A regra está no `CLAUDE.md` (seção **Convenções**).

- Planejamento/documentação → `docs/<assunto>` (PR de docs).
- Feature → `feat/<pasta da feature>`, criada sozinha pelo `/implement-and-evaluate` quando
  ele é chamado a partir da `main` (antes do primeiro commit); na wave paralela, o
  `/implement-and-evaluate-tmux` cria uma branch por worktree.

Este `PLANO.md` é o seu checklist: as skills **não leem** este arquivo. Elas leem
`docs/PRD.md` (waves em A.4), `docs/prd_progress.json` e as pastas `docs/Fxx-*/`.

## Fase 2.5 — Levar o PRD para a main

- [x] Branch `docs/prd` com `docs/PRD.md`, `docs/prd_progress.json`, `docs/enunciado.md`,
      `docs/PLANO.md` e `CLAUDE.md` → PR → **você mergeia** → `git checkout main && git pull` (PR #1, merge `0fbb855`)

## Fase 3 — Stack e harness documentados

- [x] Decidir a stack (só Node no host; o resto em container) e o mecanismo de R07
      (ex.: decremento atômico condicional ou lock na linha do evento)
      → Next.js + TypeScript, Postgres 16 + Drizzle, Vitest + Playwright; R07 por `UPDATE`
      condicional atômico
- [x] Decidir o gateway simulado: resposta assíncrona, atraso configurável por variável
      só nos testes, modo padrão fiel ao brief (2–5 s / 30–40 s)
      → fila no banco + worker no processo do app; `GATEWAY_DELAY_SCALE` só nos testes
- [x] Preencher no `CLAUDE.md`: `Stack deste projeto` e `Ambiente de avaliação` (com as
      variáveis de porta de cada serviço)
- [x] Ajustar `permissions.allow` do `.claude/settings.json` à stack (incluir `tmux`, os
      comandos de subir/derrubar/gates)
- [x] Branch `docs/stack` → PR → merge → `git pull` (PR #2); depois, Fase 4 W1: `/spec-writer F01`

## Fases 4 e 5 — Spec e implementação, wave por wave

Waves do PRD (Anexo A.4). Só a **W4 roda em paralelo**; as outras têm uma feature cada e
rodam em sequência, uma depois do merge da anterior.

| Wave | Features | Modo | Comando de execução |
|---|---|---|---|
| W1 | F01 Fundação e contas | sequencial (fundação) | `/implement-and-evaluate F01` |
| W2 | F02 Eventos do organizador | sequencial | `/implement-and-evaluate F02` |
| W3 | F03 Vitrine e compra | sequencial | `/implement-and-evaluate F03` |
| W4 | F04 API de parceiros · F05 Check-in · F06 Efeitos do cancelamento | **paralela** | `/implement-and-evaluate-tmux wave 4` |
| W5 | F07 Painel do evento | sequencial | `/implement-and-evaluate F07` |

Gere o trio de cada wave **depois** do merge da wave anterior: o `spec-writer` lê a
codebase, e a spec da F02 precisa enxergar o que a F01 de fato construiu.

### Roteiro de uma wave sequencial (W1, W2, W3, W5)

1. `git checkout main && git pull`
2. `/spec-writer F0x` — gera `docs/F0x-<nome>/spec.md`, `plan.md` e `contract.md`, sem commitar
   (na F01, com entrevista: ela fixa as convenções que as outras herdam)
3. Revise o `contract.md` (é o que o avaliador vai cobrar; último ponto barato de ajuste)
4. `/implement-and-evaluate F0x` — a partir da `main`, ele cria `feat/F0x-<nome>` antes do
   primeiro commit, leva o trio junto, roda implementar → avaliar → corrigir, abre o PR e,
   sem problema de integração, **mergeia o PR** e atualiza a `main` local (Step 7.10)
5. Leia o `## Findings` do PR (desvios e achados ficam registrados ali e no journal, sem
   segurar o merge); se o PR ficou aberto, o relatório diz por quê

- [x] W1 — F01 (PR #3, merge `827d0cb`)
- [ ] Conferir o harness da F01 à mão — clone limpo, subir, derrubar com `docker ps` vazio,
      subir de novo
- [ ] W2 — F02
- [ ] W3 — F03

### Roteiro da wave paralela (W4)

1. `git checkout main && git pull`
2. `git checkout -b docs/spec-wave-4`
3. `/spec-writer wave 4` — gera os três trios (F04, F05, F06) em paralelo
4. Revise os três `contract.md`; commit na branch → PR → merge → `git checkout main && git pull`
   (obrigatório: as worktrees nascem da `main` e abortam com "trio ausente" sem isso)
5. `/implement-and-evaluate-tmux wave 4` — uma worktree, uma branch `feat/F0x-*` e uma janela
   tmux por feature, cada uma abrindo e mergeando o próprio PR
6. Confira no relatório da wave os PRs que ficaram abertos (`pr_state=open`, tipicamente por
   conflito com o merge de outra equipe) e re-rode `/implement-and-evaluate F0x` neles; anote
   os links dos três PRs no README
7. Confira a prova de paralelismo: o primeiro commit de cada PR é anterior ao último commit
   dos outros

- [ ] W4 — F04, F05, F06 (paralela)
- [ ] W5 — F07 (roteiro sequencial)

### Conferências do planejamento (a cada trio gerado)

- [ ] Todo critério do PRD da feature no `Coverage Manifest` do contrato
- [ ] Todo critério cross-feature (A.7) no contrato da feature dona
- [ ] Contrato da F01 cobre subir, derrubar, subir de novo e a seed idempotente
- [ ] Contrato da F04 cobre a rajada de 30 compras (5×202, 25×409) em duas rodadas
- [ ] Contrato da F07 cobre os números exatos do painel dos passos 9 e 14 do fluxo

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
- [ ] README e `AGENTS.md` entram por branch `docs/entrega` + PR, como todo o resto
- [ ] Repositório **público**, tudo na `main`
- [ ] Último ensaio: clone limpo em pasta vazia, seguir o README do zero
