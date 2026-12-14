import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { checkInTicket } from "@/server/checkin/checkin";
import { resolveDuePayments } from "@/server/gateway/worker";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG_A = "usr_orgaorgaorgaorga";
const ORG_B = "usr_orgborgborgborgb";
const PAULA = "usr_paulapaulapaula1";

async function insertEvent(patch: Partial<typeof events.$inferInsert> = {}): Promise<string> {
  const id = patch.id ?? `evt_${Math.random().toString(36).slice(2, 18).padEnd(16, "a")}`;
  await getDb()
    .insert(events)
    .values({
      id,
      organizerId: ORG_A,
      name: "Evento",
      venue: "Local",
      startsAt: new Date(Date.now() + 30 * 86400_000),
      capacity: 20,
      priceCents: 2000,
      status: "published",
      publishedAt: new Date(),
      ...patch,
    });
  return id;
}

/** Compra pela vitrine e, quando pedido, resolve o pagamento adiantando o relógio do worker. */
async function buy(
  eventId: string,
  card: string,
  { resolve = true, channel = "storefront" as "storefront" | "api" } = {},
): Promise<string> {
  const result = await purchaseTicket(
    channel === "storefront"
      ? { eventId, channel, buyerUserId: PAULA, buyerEmail: "paula@example.com", cardNumber: card }
      : { eventId, channel, buyerEmail: "parceiro@example.com", cardNumber: card },
  );
  if (!result.ok) throw new Error(result.reason);
  if (resolve) await resolveDuePayments(new Date(Date.now() + 60_000));
  return result.ticket.code;
}

async function ticketByCode(code: string) {
  const [row] = await getDb().select().from(tickets).where(eq(tickets.code, code));
  return row!;
}

async function cancel(eventId: string) {
  await getDb().update(events).set({ status: "cancelled", cancelledAt: new Date() }).where(eq(events.id, eventId));
}

const checkIn = (eventId: string, code: string, organizerId = ORG_A) => checkInTicket({ organizerId, eventId, code });

describe("checkInTicket", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb()
      .insert(users)
      .values([
        { id: ORG_A, name: "Ana", email: "a@example.com", passwordHash: "x", role: "organizer" },
        { id: ORG_B, name: "Bruno", email: "b@example.com", passwordHash: "x", role: "organizer" },
        { id: PAULA, name: "Paula", email: "paula@example.com", passwordHash: "x", role: "participant" },
      ]);
  });

  it("confirmado sem check-in → admitted e grava checked_in_at", async () => {
    const id = await insertEvent();
    const code = await buy(id, "4000000000000001");
    expect(await checkIn(id, code)).toEqual({ ok: true, outcome: "admitted" });
    const t = await ticketByCode(code);
    expect(t.checkedInAt).not.toBeNull();
    expect(t.status).toBe("confirmed");
  });

  it("segundo check-in → already_used e mantém o primeiro momento", async () => {
    const id = await insertEvent();
    const code = await buy(id, "4000000000000001");
    await checkIn(id, code);
    const first = (await ticketByCode(code)).checkedInAt;
    expect(await checkIn(id, code)).toEqual({ ok: true, outcome: "already_used" });
    expect((await ticketByCode(code)).checkedInAt).toEqual(first);
  });

  it("pending e declined → not_confirmed sem gravar", async () => {
    const id = await insertEvent();
    const declined = await buy(id, "4000000000000002");
    const pending = await buy(id, "4000000000000003", { resolve: false });
    expect((await ticketByCode(declined)).status).toBe("declined");
    expect(await checkIn(id, pending)).toEqual({ ok: true, outcome: "not_confirmed" });
    expect(await checkIn(id, declined)).toEqual({ ok: true, outcome: "not_confirmed" });
    expect((await ticketByCode(pending)).checkedInAt).toBeNull();
    expect((await ticketByCode(declined)).checkedInAt).toBeNull();
  });

  it("código inexistente → invalid_ticket", async () => {
    const id = await insertEvent();
    expect(await checkIn(id, "ZZZZZZZZ")).toEqual({ ok: true, outcome: "invalid_ticket" });
    expect(await checkIn(id, "ZZZZZZZZZZZZ")).toEqual({ ok: true, outcome: "invalid_ticket" });
    expect(await checkIn(id, "Z".repeat(80))).toEqual({ ok: true, outcome: "invalid_ticket" });
  });

  it("ingresso de outro evento (mesmo e outro organizador) → invalid_ticket", async () => {
    const id = await insertEvent();
    const otherA = await insertEvent();
    const otherB = await insertEvent({ organizerId: ORG_B });
    const codeA = await buy(otherA, "4000000000000001");
    const codeB = await buy(otherB, "4000000000000001");
    expect(await checkIn(id, codeA)).toEqual({ ok: true, outcome: "invalid_ticket" });
    expect(await checkIn(id, codeB)).toEqual({ ok: true, outcome: "invalid_ticket" });
    expect((await ticketByCode(codeA)).checkedInAt).toBeNull();
    expect((await ticketByCode(codeB)).checkedInAt).toBeNull();
  });

  it("evento cancelado: ingresso do evento → event_cancelled", async () => {
    const id = await insertEvent();
    const confirmed = await buy(id, "4000000000000001");
    const used = await buy(id, "4000000000000001");
    await checkIn(id, used);
    const pending = await buy(id, "4000000000000003", { resolve: false });
    await cancel(id);
    for (const code of [confirmed, used, pending]) {
      expect(await checkIn(id, code)).toEqual({ ok: true, outcome: "event_cancelled" });
    }
    expect((await ticketByCode(confirmed)).checkedInAt).toBeNull();
  });

  it("evento cancelado: código de outro evento → invalid_ticket", async () => {
    const id = await insertEvent();
    const other = await insertEvent();
    const code = await buy(other, "4000000000000001");
    await cancel(id);
    expect(await checkIn(id, code)).toEqual({ ok: true, outcome: "invalid_ticket" });
    expect(await checkIn(id, "ZZZZZZZZ")).toEqual({ ok: true, outcome: "invalid_ticket" });
  });

  it("evento de outro organizador → event_not_found sem gravar", async () => {
    const id = await insertEvent();
    const code = await buy(id, "4000000000000001");
    expect(await checkIn(id, code, ORG_B)).toEqual({ ok: false, reason: "event_not_found" });
    expect(await checkIn("evt_naoexistenaoexist", code)).toEqual({ ok: false, reason: "event_not_found" });
    expect(await checkIn("", code)).toEqual({ ok: false, reason: "event_not_found" });
    expect((await ticketByCode(code)).checkedInAt).toBeNull();
  });

  it("ingresso de canal api → admitted", async () => {
    const id = await insertEvent();
    const code = await buy(id, "4000000000000001", { channel: "api" });
    expect(await checkIn(id, code)).toEqual({ ok: true, outcome: "admitted" });
  });

  it("dez check-ins simultâneos do mesmo código → um admitted", async () => {
    const id = await insertEvent();
    const code = await buy(id, "4000000000000001");
    const results = await Promise.all(Array.from({ length: 10 }, () => checkIn(id, code)));
    const outcomes = results.map((r) => (r.ok ? r.outcome : r.reason));
    expect(outcomes.filter((o) => o === "admitted")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "already_used")).toHaveLength(9);
  });
});
