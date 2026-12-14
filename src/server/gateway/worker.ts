import { and, asc, eq, lte, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, tickets } from "@/db/schema";

export const WORKER_INTERVAL_MS = 200;
const BATCH_SIZE = 100;

export type ResolveSummary = { confirmed: number; declined: number; skipped: number };

/**
 * Aplica a resposta do gateway aos ingressos pendentes cujo vencimento já passou (BR-10).
 * Toda escrita é condicionada a `status = 'pending'`: uma resposta para ingresso que já mudou de
 * status (cancelamento da F06, por exemplo) não altera nada (R11). A recusa libera a vaga na mesma
 * transação.
 */
export async function resolveDuePayments(now: Date = new Date(), db: Db = getDb()): Promise<ResolveSummary> {
  const due = await db
    .select({ id: tickets.id, outcome: tickets.gatewayOutcome })
    .from(tickets)
    .where(and(eq(tickets.status, "pending"), lte(tickets.gatewayDueAt, now)))
    .orderBy(asc(tickets.gatewayDueAt))
    .limit(BATCH_SIZE);

  const summary: ResolveSummary = { confirmed: 0, declined: 0, skipped: 0 };
  for (const item of due) {
    if (item.outcome === "approve") {
      const rows = await db
        .update(tickets)
        .set({ status: "confirmed", resolvedAt: sql`now()` })
        .where(and(eq(tickets.id, item.id), eq(tickets.status, "pending")))
        .returning({ id: tickets.id });
      if (rows.length > 0) summary.confirmed++;
      else summary.skipped++;
    } else {
      const declined = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(tickets)
          .set({ status: "declined", resolvedAt: sql`now()` })
          .where(and(eq(tickets.id, item.id), eq(tickets.status, "pending")))
          .returning({ eventId: tickets.eventId });
        if (!row) return false;
        await tx
          .update(events)
          .set({ reserved: sql`${events.reserved} - 1`, updatedAt: sql`now()` })
          .where(and(eq(events.id, row.eventId), sql`${events.reserved} > 0`));
        return true;
      });
      if (declined) summary.declined++;
      else summary.skipped++;
    }
  }
  return summary;
}

type WorkerState = { timer?: ReturnType<typeof setInterval>; running: boolean };

const holder = globalThis as unknown as { __catracaPaymentWorker?: WorkerState };

/**
 * Inicia o polling do worker uma única vez por processo (guarda em `globalThis`), sem sobrepor
 * ciclos. Uma falha num ciclo é registrada e o próximo ciclo tenta de novo.
 */
export function startPaymentWorker(intervalMs: number = WORKER_INTERVAL_MS): void {
  if (holder.__catracaPaymentWorker?.timer) return;
  const state: WorkerState = { running: false };
  holder.__catracaPaymentWorker = state;
  state.timer = setInterval(() => {
    if (state.running) return;
    state.running = true;
    resolveDuePayments()
      .catch((error: unknown) => {
        console.error("[gateway-worker] erro ao resolver pagamentos:", error);
      })
      .finally(() => {
        state.running = false;
      });
  }, intervalMs);
}

/** Para o worker (usado em testes). */
export function stopPaymentWorker(): void {
  const state = holder.__catracaPaymentWorker;
  if (state?.timer) clearInterval(state.timer);
  holder.__catracaPaymentWorker = undefined;
}
