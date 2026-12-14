import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db/client";
import { events, tickets } from "@/db/schema";
import { CHECKIN_MESSAGES, MAX_TICKET_CODE_INPUT } from "@/lib/validation";

/** Resultado do check-in, na ordem de R10 (a primeira situação verdadeira vence). */
export type CheckInOutcome = "invalid_ticket" | "event_cancelled" | "not_confirmed" | "already_used" | "admitted";

export type CheckInResult = { ok: true; outcome: CheckInOutcome } | { ok: false; reason: "event_not_found" };

/** Mensagem exibida para cada resultado, byte a byte do brief (R10). */
export const CHECKIN_OUTCOME_MESSAGE: Record<CheckInOutcome, string> = {
  invalid_ticket: CHECKIN_MESSAGES.invalidTicket,
  event_cancelled: CHECKIN_MESSAGES.eventCancelled,
  not_confirmed: CHECKIN_MESSAGES.notConfirmed,
  already_used: CHECKIN_MESSAGES.alreadyUsed,
  admitted: CHECKIN_MESSAGES.admitted,
};

export type CheckInInput = {
  organizerId: string;
  eventId: string;
  /** Código já normalizado (trim + maiúsculas). */
  code: string;
};

/**
 * Registra "Entrada liberada" numa instrução só (BR-04): todas as condições valem ao mesmo tempo
 * (dono, evento publicado, ingresso do evento, confirmado e ainda sem check-in). Devolve se uma
 * linha foi afetada.
 */
async function tryAdmit({ organizerId, eventId, code }: CheckInInput, db: Db): Promise<boolean> {
  const rows = await db
    .update(tickets)
    .set({ checkedInAt: sql`now()` })
    .from(events)
    .where(
      and(
        eq(tickets.eventId, events.id),
        eq(events.id, eventId),
        eq(events.organizerId, organizerId),
        eq(events.status, "published"),
        eq(tickets.code, code),
        eq(tickets.status, "confirmed"),
        isNull(tickets.checkedInAt),
      ),
    )
    .returning({ id: tickets.id });
  return rows.length > 0;
}

/**
 * Leitura posterior, sem escrita, que classifica a recusa na ordem de R10 (BR-05). `null` quando
 * nenhum motivo vale (o ingresso pode ter sido confirmado entre o UPDATE e a leitura).
 */
async function classify(
  { organizerId, eventId, code }: CheckInInput,
  db: Db,
): Promise<CheckInResult | null> {
  const [event] = await db
    .select({ status: events.status })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId)))
    .limit(1);
  if (!event) return { ok: false, reason: "event_not_found" };

  const [ticket] = await db
    .select({ status: tickets.status, checkedInAt: tickets.checkedInAt })
    .from(tickets)
    .where(and(eq(tickets.code, code), eq(tickets.eventId, eventId)))
    .limit(1);
  if (!ticket) return { ok: true, outcome: "invalid_ticket" };
  if (event.status === "cancelled") return { ok: true, outcome: "event_cancelled" };
  if (ticket.status !== "confirmed") return { ok: true, outcome: "not_confirmed" };
  if (ticket.checkedInAt !== null) return { ok: true, outcome: "already_used" };
  if (event.status !== "published") {
    // Rascunho não tem ingressos (só eventos publicados vendem); defensivo, nunca libera.
    return { ok: true, outcome: "invalid_ticket" };
  }
  return null;
}

/**
 * Check-in de um ingresso na portaria de um evento do organizador (RF05.2, RF05.3, RF05.5).
 * Vale para ingressos de qualquer canal; recusas nunca alteram o ingresso.
 */
export async function checkInTicket(input: CheckInInput, db: Db = getDb()): Promise<CheckInResult> {
  const { organizerId, eventId, code } = input;
  if (!eventId || eventId.length > 100) return { ok: false, reason: "event_not_found" };

  if (code.length > MAX_TICKET_CODE_INPUT) {
    // Código longo demais: tratado como inexistente, sem consulta ao ingresso (A-05).
    const [event] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.organizerId, organizerId)))
      .limit(1);
    return event ? { ok: true, outcome: "invalid_ticket" } : { ok: false, reason: "event_not_found" };
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    if (await tryAdmit(input, db)) return { ok: true, outcome: "admitted" };
    const refusal = await classify(input, db);
    if (refusal) return refusal;
  }
  // Duas corridas seguidas sem motivo de recusa nem registro: improvável; classifica de novo.
  return (await classify(input, db)) ?? { ok: true, outcome: "already_used" };
}
