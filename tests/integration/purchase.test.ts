import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { availableSeats } from "@/lib/seats";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG = "usr_orgaorgaorgaorga";
const PAULA = "usr_paulapaulapaula1";

async function insertEvent(patch: Partial<typeof events.$inferInsert> = {}): Promise<string> {
  const id = patch.id ?? `evt_${Math.random().toString(36).slice(2, 18).padEnd(16, "a")}`;
  await getDb()
    .insert(events)
    .values({
      id,
      organizerId: ORG,
      name: "Evento",
      venue: "Local",
      startsAt: new Date(Date.now() + 30 * 86400_000),
      capacity: 2,
      priceCents: 10000,
      status: "published",
      publishedAt: new Date(),
      ...patch,
    });
  return id;
}

async function eventRow(id: string) {
  const [r] = await getDb().select().from(events).where(eq(events.id, id));
  return r!;
}

async function ticketsOf(id: string) {
  return getDb().select().from(tickets).where(eq(tickets.eventId, id));
}

describe("purchaseTicket", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb()
      .insert(users)
      .values([
        { id: ORG, name: "Org", email: "org@example.com", passwordHash: "x", role: "organizer" },
        { id: PAULA, name: "Paula", email: "paula@example.com", passwordHash: "x", role: "participant" },
      ]);
  });

  it("purchaseTicket cria pending com preço vigente e reserva", async () => {
    const id = await insertEvent({ priceCents: 10000 });
    const result = await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "ana@example.com", cardNumber: "4000000000000001" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ticket).toMatchObject({ status: "pending", priceCents: 10000, buyerUserId: null, channel: "api", eventId: id });
    expect(result.ticket.code).toMatch(/^[A-Z0-9]{8}$/);
    const ev = await eventRow(id);
    expect(ev.reserved).toBe(1);
    expect(availableSeats(ev)).toBe(1);
    const [t] = await ticketsOf(id);
    expect(t!.cardLast4).toBe("0001");
    expect(t!.gatewayOutcome).toBe("approve");
    expect(t!.gatewayDueAt.getTime()).toBeGreaterThan(t!.purchasedAt.getTime());
  });

  it("vitrine grava a conta e o e-mail do comprador", async () => {
    const id = await insertEvent();
    const result = await purchaseTicket({ eventId: id, channel: "storefront", buyerUserId: PAULA, buyerEmail: "paula@example.com", cardNumber: "4000 0000 0000 0003" });
    expect(result.ok && result.ticket.buyerUserId).toBe(PAULA);
  });

  it("purchaseTicket recusa sold_out sem criar ingresso", async () => {
    const id = await insertEvent({ capacity: 1, reserved: 1 });
    const result = await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "a@example.com", cardNumber: "4000000000000001" });
    expect(result).toEqual({ ok: false, reason: "sold_out" });
    expect(await ticketsOf(id)).toHaveLength(0);
    expect((await eventRow(id)).reserved).toBe(1);
  });

  it("purchaseTicket em rascunho, cancelado ou inexistente → event_not_available", async () => {
    const draft = await insertEvent({ status: "draft", publishedAt: null });
    const cancelled = await insertEvent({ status: "cancelled", cancelledAt: new Date() });
    const cancelledFull = await insertEvent({ status: "cancelled", cancelledAt: new Date(), capacity: 1, reserved: 1 });
    for (const eventId of [draft, cancelled, cancelledFull, "evt_inexistente0000", ""]) {
      const result = await purchaseTicket({ eventId, channel: "api", buyerEmail: "a@example.com", cardNumber: "4000000000000001" });
      expect(result, eventId).toEqual({ ok: false, reason: "event_not_available" });
    }
    expect(await getDb().select().from(tickets)).toHaveLength(0);
  });

  it("purchaseTicket com cartão inválido não reserva", async () => {
    const id = await insertEvent();
    for (const cardNumber of ["123", "400000000000001"]) {
      expect(await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "a@example.com", cardNumber })).toEqual({ ok: false, reason: "invalid_card" });
    }
    expect(await purchaseTicket({ eventId: "evt_inexistente0000", channel: "api", buyerEmail: "a@example.com", cardNumber: "400000000000001" })).toEqual({ ok: false, reason: "invalid_card" });
    expect((await eventRow(id)).reserved).toBe(0);
    expect(await ticketsOf(id)).toHaveLength(0);
  });

  it("30 compras simultâneas em lotação 5", async () => {
    const id = await insertEvent({ capacity: 5, priceCents: 1000 });
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        purchaseTicket({ eventId: id, channel: "api", buyerEmail: `c${i}@example.com`, cardNumber: "4000000000000001" }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.filter((r) => !r.ok && r.reason === "sold_out")).toHaveLength(25);
    const ev = await eventRow(id);
    expect(ev.reserved).toBe(5);
    expect(availableSeats(ev)).toBe(0);
    expect(await ticketsOf(id)).toHaveLength(5);
  });

  it("preço alterado depois não muda o valor pago", async () => {
    const id = await insertEvent({ priceCents: 3000 });
    const result = await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "a@example.com", cardNumber: "4000000000000001" });
    await getDb().update(events).set({ priceCents: 4500 }).where(eq(events.id, id));
    const [t] = await ticketsOf(id);
    expect(result.ok && result.ticket.priceCents).toBe(3000);
    expect(t!.priceCents).toBe(3000);
  });

  it("colisão de código gera outro código", async () => {
    const id = await insertEvent({ capacity: 3 });
    const codes = ["AAAAAAAA", "AAAAAAAA", "BBBBBBBB"];
    const gen = () => codes.shift()!;
    const first = await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "a@example.com", cardNumber: "4000000000000001" }, { codeGenerator: gen });
    const second = await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "b@example.com", cardNumber: "4000000000000001" }, { codeGenerator: gen });
    expect(first.ok && first.ticket.code).toBe("AAAAAAAA");
    expect(second.ok && second.ticket.code).toBe("BBBBBBBB");
    expect((await eventRow(id)).reserved).toBe(2);
  });

  it("colisão persistente desfaz a reserva", async () => {
    const id = await insertEvent({ capacity: 3 });
    await purchaseTicket({ eventId: id, channel: "api", buyerEmail: "a@example.com", cardNumber: "4000000000000001" }, { codeGenerator: () => "CCCCCCCC" });
    await expect(
      purchaseTicket({ eventId: id, channel: "api", buyerEmail: "b@example.com", cardNumber: "4000000000000001" }, { codeGenerator: () => "CCCCCCCC" }),
    ).rejects.toThrow();
    expect((await eventRow(id)).reserved).toBe(1);
    expect(await ticketsOf(id)).toHaveLength(1);
  });
});
