# Orchestration Journal — F06 Efeitos Do Cancelamento Nos Ingressos

*Gerado pelo `implement-and-evaluate`. Cada execução produz um novo arquivo com timestamp. Não edite à mão.*

**Run:** `2026-12-14T03-02-59Z`
**Feature folder:** `docs/F06-efeitos-do-cancelamento-nos-ingressos`
**Branch:** `feat/F06-efeitos-do-cancelamento-nos-ingressos`
**Started at:** `2026-12-14T03:02:59Z`
**Retry budget:** `3`
**Status:** `running`

**Overrides applied (orchestrator-level):**
- `branch: feat/F06-efeitos-do-cancelamento-nos-ingressos (já é branch de trabalho)` — Step 2.5 no-op (execução dentro de worktree)

**Overrides forwarded to implement-feature (cycle 0 only):**

*(none)*

**Overrides ignored:**

*(none)*

---

## Cycle Log

| # | Kind | Status | Counts / Notes | Artifact |
|---|---|---|---|---|
| 0 | implement-feature | `success` | phases `3/3` committed | — |
| 0 | evaluator | `clean` | `P=15 F=0 B=0 M=0 S=0` (of `15`) · ACs `✓5 ✗0 ⊘0` | `eval-report-2026-12-14T03-14-01Z.md` |

---

## Cycle Detail

### Cycle 0 — implement-feature → evaluator

**implement-feature**

- Status: `success`
- Phases committed: `3/3`
- Abort reason (if any): `none`
- Soft-fails / regressions / deviations: 5 desvios declarados (lock de evento na recusa do `resolveDuePayments` para evitar deadlock; ordem de locks em `settleCancelledEvents`; `settleCancelledEvents` escrito na fase 1 e ligado na fase 2; teste de corrida cobre também cartão 0002; `tests/e2e/cancellation.spec.ts` em commit `test(F06)` separado). Sem regressões.

**evaluator**

- Status: `clean`
- Eval-report: `docs/F06-efeitos-do-cancelamento-nos-ingressos/eval-report-2026-12-14T03-14-01Z.md`
- Items: `P=15 F=0 B=0 M=0 S=0` of `15`
- ACs: `✓5 verified · ✗0 failed · ⊘0 undetermined` of `5`
- Failed item IDs: `none`
- Blocked item IDs: `none`
- Manual item IDs: `none`
- Abort reason (if any): `none`
- Defensive insight (if triggered): `none`

---

## Final Verdict

*(pendente)*

---

## Findings

*(pendente)*

---

## Soft-fails (run-level)

- `branch padrão` — `origin/HEAD` não é symbolic ref local; resolvida como `main` pelo fallback `git remote show origin`
