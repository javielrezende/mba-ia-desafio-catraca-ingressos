import { sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";

/** Executor aceito pelas funções deste módulo: o banco ou uma transação aberta. */
export type DbExecutor = Pick<Db, "execute">;

export type Settlement = { refunded: number; cancelled: number };

export type SweepSummary = Settlement & { events: number };

function countByStatus(rows: Array<{ status: string }>): Settlement {
  let refunded = 0;
  let cancelled = 0;
  for (const row of rows) {
    if (row.status === "refunded") refunded++;
    else if (row.status === "cancelled") cancelled++;
  }
  return { refunded, cancelled };
}

/**
 * Passagem dos ingressos de um evento cancelado (BR-02–BR-04), numa instrução só: `confirmed` vira
 * `refunded` e `pending` vira `cancelled`, qualquer que seja o canal; `declined` (e os terminais)
 * ficam fora do `WHERE`. Em `READ COMMITTED`, uma linha que o worker confirmar enquanto esta
 * instrução espera pelo lock é reavaliada e o `CASE` a leva a `refunded`.
 *
 * Deve rodar dentro da transação que grava o evento como cancelado.
 */
export async function settleEventTickets(tx: DbExecutor, eventId: string): Promise<Settlement> {
  const result = await tx.execute<{ status: string }>(sql`
    UPDATE tickets
       SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END
     WHERE event_id = ${eventId}
       AND status IN ('pending', 'confirmed')
    RETURNING status
  `);
  return countByStatus(result.rows);
}

/**
 * Varredor de segurança (BR-08), chamado a cada ciclo do worker: aplica a mesma passagem a todo
 * ingresso `pending`/`confirmed` de evento já `cancelled` e zera o `reserved` desses eventos, numa
 * transação. Em operação normal não encontra nada, porque `cancelEvent` já passou os ingressos.
 *
 * Ordem de locks: primeiro as linhas de `events` (`FOR UPDATE`), depois as de `tickets` — a mesma
 * ordem de `cancelEvent`, da compra e da recusa do worker, para não haver deadlock.
 */
export async function settleCancelledEvents(db: Db = getDb()): Promise<SweepSummary> {
  return db.transaction(async (tx) => {
    const locked = await tx.execute<{ id: string }>(sql`
      SELECT e.id
        FROM events e
       WHERE e.status = 'cancelled'
         AND (
           e.reserved > 0
           OR EXISTS (
             SELECT 1 FROM tickets t
              WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')
           )
         )
       ORDER BY e.id
       FOR UPDATE OF e
    `);
    const ids = locked.rows.map((row) => row.id);
    if (ids.length === 0) return { refunded: 0, cancelled: 0, events: 0 };

    const idList = sql.join(
      ids.map((id) => sql`${id}`),
      sql`, `,
    );
    const settled = await tx.execute<{ status: string }>(sql`
      UPDATE tickets
         SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END
       WHERE event_id IN (${idList})
         AND status IN ('pending', 'confirmed')
      RETURNING status
    `);
    await tx.execute(sql`
      UPDATE events
         SET reserved = 0, updated_at = now()
       WHERE id IN (${idList})
         AND status = 'cancelled'
    `);
    return { ...countByStatus(settled.rows), events: ids.length };
  });
}
