import { and, asc, eq, lte, ne, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, type Event } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { EventInput } from "@/lib/validation";
import { settleEventTickets, type Settlement } from "@/server/tickets/cancellation";

export type EventRefusal = "not_found" | "cancelled" | "capacity_below_reserved" | "invalid_state";

export type EventResult = { ok: true; event: Event } | { ok: false; reason: EventRefusal };

/** Insere o evento sempre como rascunho, sem vagas ocupadas (BR-03). */
export async function createEvent(organizerId: string, input: EventInput, db: Db = getDb()): Promise<Event> {
  const [row] = await db
    .insert(events)
    .values({
      id: newId("evt"),
      organizerId,
      name: input.name,
      venue: input.venue,
      startsAt: input.startsAt,
      capacity: input.capacity,
      priceCents: input.priceCents,
      status: "draft",
      reserved: 0,
    })
    .returning();
  return row!;
}

/** Eventos do organizador, por data de início crescente (BR-05). */
export async function listEventsByOrganizer(organizerId: string, db: Db = getDb()): Promise<Event[]> {
  return db
    .select()
    .from(events)
    .where(eq(events.organizerId, organizerId))
    .orderBy(asc(events.startsAt), asc(events.createdAt));
}

/** Evento só para o dono; `null` para outro organizador ou id inexistente (BR-07). */
export async function getEventForOrganizer(
  organizerId: string,
  eventId: string,
  db: Db = getDb(),
): Promise<Event | null> {
  if (!eventId || eventId.length > 100) return null;
  const [row] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId)))
    .limit(1);
  return row ?? null;
}

/** Leitura posterior (sem escrita) que só escolhe o motivo de uma recusa. */
async function classify(
  organizerId: string,
  eventId: string,
  db: Db,
  extra?: (event: Event) => EventRefusal | null,
): Promise<EventRefusal> {
  const event = await getEventForOrganizer(organizerId, eventId, db);
  if (!event) return "not_found";
  if (event.status === "cancelled") return "cancelled";
  return extra?.(event) ?? "invalid_state";
}

/**
 * Edição condicional única (BR-08): só o dono, fora do estado cancelado, e com a nova lotação
 * nunca abaixo das vagas ocupadas. Nenhuma linha afetada = recusa sem alteração.
 */
export async function updateEvent(
  organizerId: string,
  eventId: string,
  input: EventInput,
  db: Db = getDb(),
): Promise<EventResult> {
  if (!eventId || eventId.length > 100) return { ok: false, reason: "not_found" };
  const [row] = await db
    .update(events)
    .set({
      name: input.name,
      venue: input.venue,
      startsAt: input.startsAt,
      capacity: input.capacity,
      priceCents: input.priceCents,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(events.id, eventId),
        eq(events.organizerId, organizerId),
        ne(events.status, "cancelled"),
        lte(events.reserved, input.capacity),
      ),
    )
    .returning();
  if (row) return { ok: true, event: row };
  const reason = await classify(organizerId, eventId, db, (event) =>
    event.reserved > input.capacity ? "capacity_below_reserved" : null,
  );
  return { ok: false, reason };
}

/** Publicar: só a partir de rascunho (BR-04). */
export async function publishEvent(organizerId: string, eventId: string, db: Db = getDb()): Promise<EventResult> {
  if (!eventId || eventId.length > 100) return { ok: false, reason: "not_found" };
  const [row] = await db
    .update(events)
    .set({ status: "published", publishedAt: sql`now()`, updatedAt: sql`now()` })
    .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId), eq(events.status, "draft")))
    .returning();
  if (row) return { ok: true, event: row };
  return { ok: false, reason: await classify(organizerId, eventId, db) };
}

export type CancelEventResult =
  | { ok: true; event: Event; settlement: Settlement }
  | { ok: false; reason: EventRefusal };

/**
 * Cancelar: só a partir de publicado; grava `cancelled_at`; irreversível (BR-10, BR-11 da F02).
 *
 * Numa transação (F06, BR-01/BR-06/BR-07): o `UPDATE` condicional do evento (que também zera
 * `reserved`) e, só quando ele devolve linha, a passagem dos ingressos (`settleEventTickets`).
 * Se a passagem falhar, o rollback mantém o evento `published`. Recusa não toca nenhum ingresso.
 */
export async function cancelEvent(organizerId: string, eventId: string, db: Db = getDb()): Promise<CancelEventResult> {
  if (!eventId || eventId.length > 100) return { ok: false, reason: "not_found" };
  const done = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(events)
      .set({ status: "cancelled", cancelledAt: sql`now()`, reserved: 0, updatedAt: sql`now()` })
      .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId), eq(events.status, "published")))
      .returning();
    if (!row) return null;
    const settlement = await settleEventTickets(tx, eventId);
    return { event: row, settlement };
  });
  if (done) return { ok: true, event: done.event, settlement: done.settlement };
  return { ok: false, reason: await classify(organizerId, eventId, db) };
}
