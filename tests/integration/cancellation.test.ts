import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { availableSeats } from "@/lib/seats";
import { cancelEvent, createEvent, publishEvent } from "@/server/events/events";
import { resolveDuePayments } from "@/server/gateway/worker";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG_A = "usr_orgaorgaorgaorga";
const ORG_B = "usr_orgborgborgborgb";
const PAULA = "usr_paulapaulapaulap";

async function newEvent(name = "Cancelável", capacity = 5): Promise<string> {
  const e = await createEvent(ORG_A, {
    name,
    venue: "Bar Teste",
    startsAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    capacity,
    priceCents: 5000,
  });
  const published = await publishEvent(ORG_A, e.id);
  if (!published.ok) throw new Error(published.reason);
  return e.id;
}

async function buy(eventId: string, card: string, channel: "storefront" | "api" = "storefront", now = new Date()) {
  const r = await purchaseTicket(
    channel === "storefront"
      ? { eventId, channel, buyerUserId: PAULA, buyerEmail: "participante@catraca.local", cardNumber: card }
      : { eventId, channel, buyerEmail: "ana@example.com", cardNumber: card },
    { now },
  );
  if (!r.ok) throw new Error(r.reason);
  return r.ticket.id;
}

/** Aplica as respostas rápidas do gateway (relógio 6 s à frente). */
async function resolveFast() {
  return resolveDuePayments(new Date(Date.now() + 6000));
}

async function status(id: string) {
  const [t] = await getDb().select({ status: tickets.status }).from(tickets).where(eq(tickets.id, id));
  return t!.status;
}

async function event(id: string) {
  const [e] = await getDb().select().from(events).where(eq(events.id, id));
  return e!;
}

describe("cancelamento e ingressos", () => {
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

  it("cancelEvent estorna confirmados dos dois canais", async () => {
    const evt = await newEvent();
    const store = await buy(evt, "4000000000000001");
    const api = await buy(evt, "4000000000000001", "api");
    await resolveFast();
    expect(await status(store)).toBe("confirmed");
    const result = await cancelEvent(ORG_A, evt);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.settlement).toEqual({ refunded: 2, cancelled: 0 });
    expect(await status(store)).toBe("refunded");
    expect(await status(api)).toBe("refunded");
    const e = await event(evt);
    expect(e.status).toBe("cancelled");
    expect(e.reserved).toBe(0);
  });

  it("cancelEvent cancela pendentes dos dois canais", async () => {
    const evt = await newEvent();
    const store = await buy(evt, "4000000000000003");
    const api = await buy(evt, "4000000000000003", "api");
    const result = await cancelEvent(ORG_A, evt);
    expect(result.ok && result.settlement).toEqual({ refunded: 0, cancelled: 2 });
    expect(await status(store)).toBe("cancelled");
    expect(await status(api)).toBe("cancelled");
    expect((await event(evt)).reserved).toBe(0);
  });

  it("cancelEvent mantém recusados", async () => {
    const evt = await newEvent();
    const declined = await buy(evt, "4000000000000002");
    const confirmed = await buy(evt, "4000000000000001");
    await resolveFast();
    expect(await status(declined)).toBe("declined");
    const result = await cancelEvent(ORG_A, evt);
    expect(result.ok && result.settlement).toEqual({ refunded: 1, cancelled: 0 });
    expect(await status(declined)).toBe("declined");
    expect(await status(confirmed)).toBe("refunded");
  });

  it("cancelEvent zera reserved", async () => {
    const evt = await newEvent();
    await buy(evt, "4000000000000001");
    await resolveFast();
    await buy(evt, "4000000000000003");
    expect((await event(evt)).reserved).toBe(2);
    await cancelEvent(ORG_A, evt);
    const e = await event(evt);
    expect(e.reserved).toBe(0);
    expect(availableSeats(e)).toBe(0);
  });

  it("cancelEvent recusado não toca ingressos", async () => {
    const evt = await newEvent();
    const store = await buy(evt, "4000000000000001");
    await resolveFast();
    const api = await buy(evt, "4000000000000003", "api");
    expect(await cancelEvent(ORG_B, evt)).toEqual({ ok: false, reason: "not_found" });
    expect(await status(store)).toBe("confirmed");
    expect(await status(api)).toBe("pending");
    const e = await event(evt);
    expect(e.status).toBe("published");
    expect(e.reserved).toBe(2);

    const draft = await createEvent(ORG_A, {
      name: "Rascunho",
      venue: "Bar",
      startsAt: new Date(Date.now() + 86400_000),
      capacity: 2,
      priceCents: 1000,
    });
    expect(await cancelEvent(ORG_A, draft.id)).toEqual({ ok: false, reason: "invalid_state" });
    expect(await cancelEvent(ORG_A, "evt_inexistente")).toEqual({ ok: false, reason: "not_found" });
    expect(await status(store)).toBe("confirmed");
    expect(await status(api)).toBe("pending");
  });

  it("segundo cancelamento não altera os ingressos já tratados", async () => {
    const evt = await newEvent();
    const api = await buy(evt, "4000000000000001", "api");
    await resolveFast();
    expect((await cancelEvent(ORG_A, evt)).ok).toBe(true);
    expect(await cancelEvent(ORG_A, evt)).toEqual({ ok: false, reason: "cancelled" });
    expect(await status(api)).toBe("refunded");
  });

  it("cancelEvent não toca ingressos de outro evento", async () => {
    const evt = await newEvent("Cancelável");
    const kept = await newEvent("Mantido");
    const a = await buy(evt, "4000000000000001");
    const b = await buy(kept, "4000000000000001");
    await resolveFast();
    await cancelEvent(ORG_A, evt);
    expect(await status(a)).toBe("refunded");
    expect(await status(b)).toBe("confirmed");
    const k = await event(kept);
    expect(k.status).toBe("published");
    expect(k.reserved).toBe(1);
  });
});
