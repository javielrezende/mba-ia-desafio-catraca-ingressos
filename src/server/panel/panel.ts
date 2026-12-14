import { and, eq, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, tickets, type EventStatus } from "@/db/schema";

/** Os seis números do painel do evento (R12), na ordem do PRD. */
export type EventPanel = {
  /** Ingressos `confirmed`, de qualquer canal, com ou sem check-in (BR-01). */
  confirmed: number;
  /** Ingressos `pending`, de qualquer canal (BR-02). */
  pending: number;
  /** Ingressos `confirmed` com `checked_in_at` preenchido (BR-03). */
  checkIns: number;
  /** Lotação − (confirmados + pendentes); zero em cancelado; nunca negativa (BR-04). */
  availableSeats: number;
  /** Soma do valor pago (`tickets.price_cents`) dos ingressos `confirmed` (BR-05, BR-06). */
  revenueCents: number;
  /** Ingressos `refunded` (BR-07). */
  refunded: number;
};

/**
 * Vagas disponíveis do painel (BR-04, R05 literal): zero em evento cancelado; senão
 * `max(0, lotação − confirmados − pendentes)`. Rascunho segue a fórmula (mostra a lotação).
 * Regra própria do painel: o `availableSeats()` da vitrine/API continua zerando fora de publicado.
 */
export function panelAvailableSeats(input: {
  status: EventStatus;
  capacity: number;
  confirmed: number;
  pending: number;
}): number {
  if (input.status === "cancelled") return 0;
  return Math.max(0, input.capacity - input.confirmed - input.pending);
}

/**
 * Lê os seis números do painel numa única instrução SQL (BR-08): `events LEFT JOIN tickets` com
 * agregações filtradas por status, escopada pelo organizador dono. Devolve `null` quando o evento
 * não existe ou não pertence ao organizador (defesa em profundidade, BR-09).
 */
export async function getEventPanel(
  organizerId: string,
  eventId: string,
  db: Db = getDb(),
): Promise<EventPanel | null> {
  if (!eventId || eventId.length > 100) return null;
  const [row] = await db
    .select({
      status: events.status,
      capacity: events.capacity,
      confirmed: sql<string>`COUNT(${tickets.id}) FILTER (WHERE ${tickets.status} = 'confirmed')`,
      pending: sql<string>`COUNT(${tickets.id}) FILTER (WHERE ${tickets.status} = 'pending')`,
      checkIns: sql<string>`COUNT(${tickets.id}) FILTER (WHERE ${tickets.status} = 'confirmed' AND ${tickets.checkedInAt} IS NOT NULL)`,
      refunded: sql<string>`COUNT(${tickets.id}) FILTER (WHERE ${tickets.status} = 'refunded')`,
      revenueCents: sql<string>`COALESCE(SUM(${tickets.priceCents}) FILTER (WHERE ${tickets.status} = 'confirmed'), 0)`,
    })
    .from(events)
    .leftJoin(tickets, eq(tickets.eventId, events.id))
    .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId)))
    .groupBy(events.id, events.capacity, events.status);
  if (!row) return null;

  const confirmed = Number(row.confirmed);
  const pending = Number(row.pending);
  return {
    confirmed,
    pending,
    checkIns: Number(row.checkIns),
    availableSeats: panelAvailableSeats({ status: row.status, capacity: row.capacity, confirmed, pending }),
    revenueCents: Number(row.revenueCents),
    refunded: Number(row.refunded),
  };
}
