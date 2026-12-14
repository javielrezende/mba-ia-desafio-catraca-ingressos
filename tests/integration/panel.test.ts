import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { tickets, users } from "@/db/schema";
import { cancelEvent, createEvent, publishEvent, updateEvent } from "@/server/events/events";
import { resolveDuePayments } from "@/server/gateway/worker";
import { getEventPanel } from "@/server/panel/panel";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG_A = "usr_orgaorgaorgaorga";
const ORG_B = "usr_orgborgborgborgb";
const PAULA = "usr_paulapaulapaulap";

const startsAt = () => new Date(Date.now() + 30 * 24 * 3600 * 1000);

async function newEvent(capacity = 5, priceCents = 2000, publish = true): Promise<string> {
  const e = await createEvent(ORG_A, { name: "Painel", venue: "Bar Teste", startsAt: startsAt(), capacity, priceCents });
  if (publish) {
    const published = await publishEvent(ORG_A, e.id);
    if (!published.ok) throw new Error(published.reason);
  }
  return e.id;
}

async function buy(eventId: string, card: string, channel: "storefront" | "api" = "storefront") {
  const r = await purchaseTicket(
    channel === "storefront"
      ? { eventId, channel, buyerUserId: PAULA, buyerEmail: "participante@catraca.local", cardNumber: card }
      : { eventId, channel, buyerEmail: "ana@example.com", cardNumber: card },
  );
  if (!r.ok) throw new Error(r.reason);
  return r.ticket.id;
}

/** Aplica as respostas rápidas do gateway (relógio 6 s à frente). */
const resolveFast = () => resolveDuePayments(new Date(Date.now() + 6000));

async function checkIn(ticketId: string) {
  await getDb().update(tickets).set({ checkedInAt: new Date() }).where(eq(tickets.id, ticketId));
}

describe("getEventPanel", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb()
      .insert(users)
      .values([
        { id: ORG_A, name: "Ana", email: "a@example.com", passwordHash: "x", role: "organizer" },
        { id: ORG_B, name: "Bruno", email: "b@example.com", passwordHash: "x", role: "organizer" },
        { id: PAULA, name: "Paula", email: "participante@catraca.local", passwordHash: "x", role: "participant" },
      ]);
  });

  it("evento sem ingressos", async () => {
    const evt = await newEvent(4);
    expect(await getEventPanel(ORG_A, evt)).toEqual({
      confirmed: 0,
      pending: 0,
      checkIns: 0,
      availableSeats: 4,
      revenueCents: 0,
      refunded: 0,
    });
  });

  it("rascunho mostra a lotação como vagas", async () => {
    const evt = await newEvent(4, 1000, false);
    expect((await getEventPanel(ORG_A, evt))?.availableSeats).toBe(4);
  });

  it("conta os dois canais", async () => {
    const evt = await newEvent(4, 2500);
    await buy(evt, "4000000000000001");
    await buy(evt, "4000000000000001", "api");
    await resolveFast();
    const panel = await getEventPanel(ORG_A, evt);
    expect(panel).toMatchObject({ confirmed: 2, pending: 0, availableSeats: 2, revenueCents: 5000 });
  });

  it("check-in conta só confirmados", async () => {
    const evt = await newEvent(3);
    const first = await buy(evt, "4000000000000001");
    await buy(evt, "4000000000000001");
    await resolveFast();
    await checkIn(first);
    expect(await getEventPanel(ORG_A, evt)).toMatchObject({ confirmed: 2, checkIns: 1 });
  });

  it("pendente ocupa vaga e não soma receita", async () => {
    const evt = await newEvent(3, 2000);
    await buy(evt, "4000000000000001");
    await resolveFast();
    await buy(evt, "4000000000000003");
    expect(await getEventPanel(ORG_A, evt)).toMatchObject({
      confirmed: 1,
      pending: 1,
      availableSeats: 1,
      revenueCents: 2000,
    });
  });

  it("recusado e cancelado fora da receita", async () => {
    const evt = await newEvent(5, 2000);
    await buy(evt, "4000000000000001");
    await buy(evt, "4000000000000002", "api");
    await resolveFast();
    await buy(evt, "4000000000000003", "api");
    expect(await getEventPanel(ORG_A, evt)).toMatchObject({
      confirmed: 1,
      pending: 1,
      availableSeats: 3,
      revenueCents: 2000,
      refunded: 0,
    });
  });

  it("preço vigente por compra", async () => {
    const evt = await newEvent(2, 10000);
    await buy(evt, "4000000000000001");
    await buy(evt, "4000000000000001", "api");
    await resolveFast();
    const updated = await updateEvent(ORG_A, evt, {
      name: "Painel",
      venue: "Bar Teste",
      startsAt: startsAt(),
      capacity: 3,
      priceCents: 15000,
    });
    expect(updated.ok).toBe(true);
    await buy(evt, "4000000000000001", "api");
    await resolveFast();
    expect(await getEventPanel(ORG_A, evt)).toEqual({
      confirmed: 3,
      pending: 0,
      checkIns: 0,
      availableSeats: 0,
      revenueCents: 35000,
      refunded: 0,
    });
  });

  it("cancelamento estorna e zera", async () => {
    const evt = await newEvent(5, 5000);
    const confirmed = await buy(evt, "4000000000000001");
    await resolveFast();
    await checkIn(confirmed);
    await buy(evt, "4000000000000003", "api");
    const result = await cancelEvent(ORG_A, evt);
    expect(result.ok).toBe(true);
    expect(await getEventPanel(ORG_A, evt)).toEqual({
      confirmed: 0,
      pending: 0,
      checkIns: 0,
      availableSeats: 0,
      revenueCents: 0,
      refunded: 1,
    });
  });

  it("outro organizador recebe null", async () => {
    const evt = await newEvent();
    expect(await getEventPanel(ORG_B, evt)).toBeNull();
  });

  it("id inexistente recebe null", async () => {
    expect(await getEventPanel(ORG_A, "evt_naoexiste")).toBeNull();
    expect(await getEventPanel(ORG_A, "")).toBeNull();
  });
});
