import { and, asc, eq } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, type Event } from "@/db/schema";

/** Eventos à venda (BR-01): só `published`, por data de início crescente (desempate por criação). */
export async function listEventsOnSale(db: Db = getDb()): Promise<Event[]> {
  return db
    .select()
    .from(events)
    .where(eq(events.status, "published"))
    .orderBy(asc(events.startsAt), asc(events.createdAt));
}

/** Evento à venda pelo id; `null` para rascunho, cancelado ou inexistente (A-07). */
export async function getEventOnSale(eventId: string, db: Db = getDb()): Promise<Event | null> {
  if (!eventId || eventId.length > 100) return null;
  const [row] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.status, "published")))
    .limit(1);
  return row ?? null;
}
