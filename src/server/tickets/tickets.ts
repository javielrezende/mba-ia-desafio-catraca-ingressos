import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, tickets, type TicketChannel, type TicketStatus } from "@/db/schema";
import { newId } from "@/lib/ids";
import { newTicketCode } from "@/lib/ticket-code";
import { parseCardNumber } from "@/lib/validation";
import { decidePayment, delayScale } from "@/server/gateway/simulated";

export type PurchaseInput = {
  eventId: string;
  channel: TicketChannel;
  /** Conta do comprador; obrigatória na vitrine, ausente no canal de parceiros (D04). */
  buyerUserId?: string | null;
  buyerEmail: string;
  cardNumber: string;
};

export type PurchasedTicket = {
  id: string;
  code: string;
  eventId: string;
  channel: TicketChannel;
  buyerUserId: string | null;
  buyerEmail: string;
  status: TicketStatus;
  priceCents: number;
  purchasedAt: Date;
};

export type PurchaseRefusal = "invalid_card" | "event_not_available" | "sold_out";

export type PurchaseResult = { ok: true; ticket: PurchasedTicket } | { ok: false; reason: PurchaseRefusal };

export type PurchaseOptions = {
  db?: Db;
  now?: Date;
  rng?: () => number;
  /** Gerador de código (injetável para testar a colisão). */
  codeGenerator?: () => string;
};

const MAX_CODE_ATTEMPTS = 5;

function isCodeCollision(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as { code?: string; constraint?: string; cause?: unknown };
    if (e.code === "23505" && e.constraint === "tickets_code_key") return true;
    current = e.cause;
  }
  return false;
}

/**
 * Compra de um ingresso (BR-04–BR-06, BR-11, BR-13), servindo à vitrine e à API de parceiros.
 *
 * 1. Valida o cartão antes de qualquer escrita.
 * 2. Numa transação curta: `UPDATE` condicional atômico que reserva a vaga e devolve o preço
 *    vigente; depois o `INSERT` do ingresso `pending` com esse preço. Erro no `INSERT` desfaz a
 *    reserva.
 * 3. Sem linha no passo de reserva: leitura posterior (sem escrita) classifica a recusa.
 */
export async function purchaseTicket(input: PurchaseInput, options: PurchaseOptions = {}): Promise<PurchaseResult> {
  const card = parseCardNumber(input.cardNumber);
  if (!card.ok) return { ok: false, reason: "invalid_card" };

  const eventId = typeof input.eventId === "string" ? input.eventId : "";
  if (!eventId || eventId.length > 100) return { ok: false, reason: "event_not_available" };

  const db = options.db ?? getDb();
  const purchasedAt = options.now ?? new Date();
  const decision = decidePayment(card.last4, options.rng);
  const gatewayDueAt = new Date(purchasedAt.getTime() + Math.round(decision.delayMs * delayScale()));
  const generate = options.codeGenerator ?? newTicketCode;
  const buyerUserId = input.channel === "storefront" ? (input.buyerUserId ?? null) : null;

  const ticket = await db.transaction(async (tx) => {
    const [reserved] = await tx
      .update(events)
      .set({ reserved: sql`${events.reserved} + 1`, updatedAt: sql`now()` })
      .where(
        and(
          eq(events.id, eventId),
          eq(events.status, "published"),
          sql`${events.reserved} < ${events.capacity}`,
        ),
      )
      .returning({ priceCents: events.priceCents });
    if (!reserved) return null;

    for (let attempt = 1; ; attempt++) {
      try {
        // Savepoint: uma colisão de código não aborta a transação inteira.
        return await tx.transaction(async (sp) => {
          const [row] = await sp
            .insert(tickets)
            .values({
              id: newId("tkt"),
              code: generate(),
              eventId,
              channel: input.channel,
              buyerUserId,
              buyerEmail: input.buyerEmail,
              status: "pending",
              priceCents: reserved.priceCents,
              cardLast4: card.last4,
              gatewayOutcome: decision.outcome,
              gatewayDueAt,
              purchasedAt,
            })
            .returning();
          return row!;
        });
      } catch (error) {
        if (attempt < MAX_CODE_ATTEMPTS && isCodeCollision(error)) continue;
        throw error;
      }
    }
  });

  if (!ticket) {
    const [event] = await db
      .select({ status: events.status })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    return { ok: false, reason: event?.status === "published" ? "sold_out" : "event_not_available" };
  }

  return {
    ok: true,
    ticket: {
      id: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      channel: ticket.channel,
      buyerUserId: ticket.buyerUserId,
      buyerEmail: ticket.buyerEmail,
      status: ticket.status,
      priceCents: ticket.priceCents,
      purchasedAt: ticket.purchasedAt,
    },
  };
}

export type MyTicketRow = {
  id: string;
  code: string;
  status: TicketStatus;
  priceCents: number;
  purchasedAt: Date;
  eventId: string;
  eventName: string;
  eventStartsAt: Date;
};

/** "Meus ingressos" (BR-12): só ingressos da vitrine do usuário, do mais recente ao mais antigo. */
export async function listStorefrontTicketsForUser(userId: string, db: Db = getDb()): Promise<MyTicketRow[]> {
  return db
    .select({
      id: tickets.id,
      code: tickets.code,
      status: tickets.status,
      priceCents: tickets.priceCents,
      purchasedAt: tickets.purchasedAt,
      eventId: events.id,
      eventName: events.name,
      eventStartsAt: events.startsAt,
    })
    .from(tickets)
    .innerJoin(events, eq(events.id, tickets.eventId))
    .where(and(eq(tickets.channel, "storefront"), eq(tickets.buyerUserId, userId)))
    .orderBy(desc(tickets.purchasedAt), desc(tickets.id));
}

export type TicketLookup = {
  id: string;
  code: string;
  eventId: string;
  status: TicketStatus;
  checkedInAt: Date | null;
};

/** Um ingresso pelo id, de qualquer canal (consulta da API de parceiros); `null` se não existir. */
export async function getTicketById(id: string, db: Db = getDb()): Promise<TicketLookup | null> {
  if (typeof id !== "string" || !id || id.length > 100) return null;
  const [row] = await db
    .select({
      id: tickets.id,
      code: tickets.code,
      eventId: tickets.eventId,
      status: tickets.status,
      checkedInAt: tickets.checkedInAt,
    })
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);
  return row ?? null;
}
