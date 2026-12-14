import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { resolveDuePayments } from "@/server/gateway/worker";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG = "usr_orgaorgaorgaorga";
const EVT = "evt_workerworkerwork";

async function buy(card: string, now = new Date()) {
  const r = await purchaseTicket({ eventId: EVT, channel: "api", buyerEmail: "a@example.com", cardNumber: card }, { now });
  if (!r.ok) throw new Error(r.reason);
  return r.ticket.id;
}

async function ticket(id: string) {
  const [t] = await getDb().select().from(tickets).where(eq(tickets.id, id));
  return t!;
}

async function reserved() {
  const [e] = await getDb().select().from(events).where(eq(events.id, EVT));
  return e!.reserved;
}

describe("resolveDuePayments", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb().insert(users).values({ id: ORG, name: "Org", email: "org@example.com", passwordHash: "x", role: "organizer" });
    await getDb().insert(events).values({
      id: EVT, organizerId: ORG, name: "Pagamento", venue: "Local", startsAt: new Date(Date.now() + 86400_000 * 30),
      capacity: 5, priceCents: 3000, status: "published", publishedAt: new Date(),
    });
  });

  it("resolveDuePayments aprova e recusa vencidos", async () => {
    const approve = await buy("4000000000000001");
    const decline = await buy("4000000000000002");
    const other = await buy("4000000000000005");
    expect(await reserved()).toBe(3);
    const summary = await resolveDuePayments(new Date(Date.now() + 6000));
    expect(summary).toMatchObject({ confirmed: 1, declined: 2 });
    expect((await ticket(approve)).status).toBe("confirmed");
    expect((await ticket(approve)).resolvedAt).not.toBeNull();
    expect((await ticket(decline)).status).toBe("declined");
    expect((await ticket(other)).status).toBe("declined");
    expect(await reserved()).toBe(1);
  });

  it("resolveDuePayments não toca não vencidos", async () => {
    const fast = await buy("4000000000000001");
    const slow = await buy("4000000000000003");
    const slowDecline = await buy("4000000000000004");
    await resolveDuePayments(new Date(Date.now() + 25_000));
    expect((await ticket(fast)).status).toBe("confirmed");
    expect((await ticket(slow)).status).toBe("pending");
    expect((await ticket(slowDecline)).status).toBe("pending");
    await resolveDuePayments(new Date(Date.now() + 41_000));
    expect((await ticket(slow)).status).toBe("confirmed");
    expect((await ticket(slowDecline)).status).toBe("declined");
    expect(await reserved()).toBe(2);
  });

  it("resolveDuePayments ignora ingresso já cancelled", async () => {
    const id = await buy("4000000000000002");
    await getDb().update(tickets).set({ status: "cancelled" }).where(eq(tickets.id, id));
    const before = await reserved();
    const summary = await resolveDuePayments(new Date(Date.now() + 6000));
    expect(summary).toEqual({ confirmed: 0, declined: 0, skipped: 0 });
    expect((await ticket(id)).status).toBe("cancelled");
    expect(await reserved()).toBe(before);
  });
});
