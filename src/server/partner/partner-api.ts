import type { Db } from "@/db/client";
import type { TicketStatus } from "@/db/schema";
import { formatIsoOffset } from "@/lib/datetime";
import { availableSeats } from "@/lib/seats";
import { parsePartnerPurchase } from "@/lib/validation";
import { listEventsOnSale } from "@/server/storefront/storefront";
import { getTicketById, purchaseTicket, type PurchaseOptions } from "@/server/tickets/tickets";

/** Casos de uso da API de parceiros (F04), sem conhecer `Request`/`Response`. */

export type PartnerEvent = {
  id: string;
  name: string;
  startsAt: string;
  priceCents: number;
  availableSeats: number;
};

export type PartnerPurchase = { ticketId: string; code: string; status: "pending" };

export type PartnerTicket = {
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatus;
  checkedIn: boolean;
};

export type PartnerPurchaseResult =
  | { status: 202; body: PartnerPurchase }
  | { status: 422; error: "invalid_request" }
  | { status: 404; error: "event_not_available" }
  | { status: 409; error: "sold_out" };

/** Listagem (BR-02–BR-04): eventos publicados, cinco chaves na ordem do contrato fixo. */
export async function listPartnerEvents(db?: Db): Promise<PartnerEvent[]> {
  const rows = await listEventsOnSale(db);
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    startsAt: formatIsoOffset(e.startsAt),
    priceCents: e.priceCents,
    availableSeats: availableSeats(e),
  }));
}

/**
 * Compra (BR-05–BR-07): valida o corpo antes de qualquer leitura do evento e chama o mesmo
 * `purchaseTicket` da vitrine com o canal `api`. A recusa vira o status fixado pelo brief.
 */
export async function purchaseForPartner(
  eventId: string,
  body: unknown,
  options: PurchaseOptions = {},
): Promise<PartnerPurchaseResult> {
  const input = parsePartnerPurchase(body);
  if (!input.ok) return { status: 422, error: "invalid_request" };

  const result = await purchaseTicket(
    { eventId, channel: "api", buyerEmail: input.buyerEmail, cardNumber: input.cardNumber },
    options,
  );
  if (result.ok) {
    return { status: 202, body: { ticketId: result.ticket.id, code: result.ticket.code, status: "pending" } };
  }
  switch (result.reason) {
    case "event_not_available":
      return { status: 404, error: "event_not_available" };
    case "sold_out":
      return { status: 409, error: "sold_out" };
    case "invalid_card":
      return { status: 422, error: "invalid_request" };
  }
}

/** Consulta (BR-11): qualquer ingresso, de qualquer canal; `null` se não existir. */
export async function getPartnerTicket(ticketId: string, db?: Db): Promise<PartnerTicket | null> {
  const t = await getTicketById(ticketId, db);
  if (!t) return null;
  return {
    ticketId: t.id,
    code: t.code,
    eventId: t.eventId,
    status: t.status,
    checkedIn: t.checkedInAt !== null,
  };
}
