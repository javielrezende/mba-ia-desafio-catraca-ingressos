# Orchestration Journal — F03 Vitrine E Compra

*Gerado pelo `implement-and-evaluate`. Cada execução produz um novo arquivo com timestamp. Não edite à mão.*

**Run:** `2026-12-14T02-12-02Z`
**Feature folder:** `docs/F03-vitrine-e-compra/`
**Branch:** `feat/F03-vitrine-e-compra`
**Started at:** `2026-12-14T02:12:02Z`
**Retry budget:** `3`
**Status:** `success`

**Overrides applied (orchestrator-level):**
- `branch: feat/F03-vitrine-e-compra (criada)` — Step 2.5, a partir da `main` atualizada (`9ddd49b`)
- `default branch: main` — resolvida pelo fallback `git remote show origin` (`origin/HEAD` local não é symbolic ref)

**Overrides forwarded to implement-feature (cycle 0 only):**

*(none)*

**Overrides ignored:**

*(none)*

---

## Cycle Log

| # | Kind | Status | Counts / Notes | Artifact |
|---|---|---|---|---|
| 0 | implement-feature | `success` | phases `4/4` committed | — |
| 0 | evaluator | `clean` | `P=46 F=0 B=0 M=0 S=0` (of `46`) · ACs `✓15 ✗0 ⊘0` | `eval-report-2026-12-14T02-30-54Z.md` |

---

## Cycle Detail

### Cycle 0 — implement-feature → evaluator

**implement-feature**

- Status: `success`
- Phases committed: `4/4` (`9511923`, `7e79e75`, `9b73a0f`, `b492a14`)
- Abort reason (if any): `none`
- Soft-fails / regressions / deviations: regressões nenhuma (`npm run gates` exit 0; E2E 35/35); soft-fail `.env.example` não lido (deny `Read(./.env.*)`); 8 desvios declarados (ver `## Findings`)

**evaluator**

- Status: `clean`
- Eval-report: `docs/F03-vitrine-e-compra/eval-report-2026-12-14T02-30-54Z.md`
- Items: `P=46 F=0 B=0 M=0 S=0` of `46`
- ACs: `✓15 verified · ✗0 failed · ⊘0 undetermined` of `15`
- Failed item IDs: `none`
- Blocked item IDs: `none`
- Manual item IDs: `none`
- Abort reason (if any): `none`
- Defensive insight (if triggered): `none`

---

## Final Verdict

**Status:** `success`

**Completed at:** `2026-12-14T02:47:00Z`

**Total cycles:** `1` (1 implement-feature + `0` fix-runner)

**Total commits across cycles:** `4` (`4` das fases do implement-feature + `0` commits de fix)

**All eval-reports produced:**

1. `docs/F03-vitrine-e-compra/eval-report-2026-12-14T02-30-54Z.md`

**Items still failing or blocked at end of run:**

*(none)*

**Items still MANUAL at end of run:**

*(none)*

**Pull request:**

- `push, abertura e merge automático do PR acontecem depois do commit que inclui este journal; resultado e URL no chat report`

**Termination reason (one paragraph):**

O evaluator deu veredito `clean` já no ciclo 0: 46/46 itens PASS e 15/15 ACs verificados. A branch estava em dia com `origin/main` (`git merge` respondeu "Already up to date"), então não houve merge nem reavaliação.

---

## Findings

**Desvios do implementador**

- Seed: o campo `reserved` saiu de `SEED_EVENTS` e passou a vir de `seedReserved(eventId)`, calculado a partir de `SEED_TICKETS` (`src/db/seed.ts`), para que `reserved` = pendentes + confirmados não possa divergir.
- Compra recusada por `sold_out` chama `revalidatePath('/eventos/<id>')`: a página troca o formulário por "Ingressos esgotados" e mostra 0 vagas na mesma resposta (BR-07). O formulário também mostra "Ingressos esgotados" se a revalidação não chegar, e o texto aparece uma vez só.
- "Compra registrada…" só aparece quando `?compra=` é um ingresso do próprio participante, e não com qualquer valor de `compra`.
- O link "Entrar" de `/criar-conta` também leva o `next` (complemento de BR-14).
- O estado vazio de "Meus ingressos" tem, além de "Você ainda não tem ingressos.", o link "Ver eventos à venda".
- `purchaseTicket` (`src/server/tickets/tickets.ts`) aceita opções injetáveis (`db`, `now`, `rng`, `codeGenerator`) para os testes. Numa colisão de código, a gravação é tentada de novo dentro de um savepoint (até 5 vezes); se a colisão persistir, a transação desfaz a reserva.
- E2E: além de `tests/e2e/storefront.spec.ts` e `my-tickets.spec.ts`, previstos no spec, foi criado `tests/e2e/purchase-edges.spec.ts` (jornada, lotação, cancelado, códigos, preço fixo, envios forçados, cartão 0004 lento). Os E2E usam o gateway no modo padrão (polling de até 6 s), sem reduzir `GATEWAY_DELAY_SCALE`.

**Lacunas declaradas pelo implementador**

- Soft-fail: `.env.example` não foi lido (regra de deny `Read(./.env.*)`). As chaves de configuração foram conferidas no `docker-compose.yml` e no código.

**Notas do evaluator**

- Proveniência suja durante a avaliação: `docs/prd_progress.json` modificado e `docs/F03-vitrine-e-compra/` não rastreada (trio + journal). Nenhum código-fonte ficou fora do commit `b492a14`.
- O nome do projeto Compose da avaliação está em minúsculas (`eval_f03_…`), porque o Compose exige isso. A limpeza da próxima execução precisa casar o prefixo `eval_f03_` sem diferenciar maiúsculas.
- Os envios forçados (API-PURCHASE-01..04) foram reproduzidos como POST multipart sem JS, com os campos `$ACTION_*` da Server Action. O redirect veio como 303 com `Location`, e o contrato não fixa o código 3xx. Esses itens e o UI-PURCHASE-01 (link "Criar conta" do conteúdo principal, não o do cabeçalho) receberam `*` por interpretação.
- Baseline visual: 0 achados mecânicos em 40 screenshots. Fora de escopo: o `datetime-local` da gestão aparece em formato en-US por causa do locale do Chromium da imagem.
- WRK-PAYMENT-03/04: o recarregamento de "41 s" foi registrado entre 40,9 e 41,0 s do clique, ainda acima do atraso máximo do gateway (39,5 s). Não afeta o veredito.

**Soft-fails de nível de execução**

- `refs/remotes/origin/HEAD` local não é symbolic ref. A branch padrão (`main`) veio do fallback `git remote show origin`.

---

## Soft-fails (run-level)

- `default branch fallback` — `refs/remotes/origin/HEAD` não é symbolic ref; a branch `main` veio de `git remote show origin`.
