import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as purchasePOST } from "@/app/api/partner/events/[eventId]/purchases/route";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG = "usr_orgaorgaorgaorga";

async function newEvent(capacity: number): Promise<string> {
  const id = `evt_${Math.random().toString(36).slice(2, 18).padEnd(16, "a")}`;
  await getDb().insert(events).values({
    id,
    organizerId: ORG,
    name: "Rajada",
    venue: "Local",
    startsAt: new Date(Date.now() + 30 * 86400_000),
    capacity,
    priceCents: 1000,
    status: "published",
    publishedAt: new Date(),
  });
  return id;
}

function post(eventId: string, n: number): Promise<Response> {
  const request = new Request(`http://localhost/api/partner/events/${eventId}/purchases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ buyerEmail: `carga${n}@example.com`, cardNumber: "4000000000000001" }),
  });
  return purchasePOST(request, { params: Promise.resolve({ eventId }) });
}

async function stateOf(eventId: string) {
  const [ev] = await getDb().select().from(events).where(eq(events.id, eventId));
  const rows = await getDb().select().from(tickets).where(eq(tickets.eventId, eventId));
  return { reserved: ev!.reserved, tickets: rows };
}

describe("rajada pela API de parceiros", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb().insert(users).values({ id: ORG, name: "Org", email: "org@example.com", passwordHash: "x", role: "organizer" });
  });

  for (const round of [1, 2]) {
    it(`rajada de 30 numa lotação 5, rodada ${round}`, async () => {
      const id = await newEvent(5);
      const responses = await Promise.all(Array.from({ length: 30 }, (_, i) => post(id, i + 1)));
      const accepted = responses.filter((r) => r.status === 202);
      const refused = responses.filter((r) => r.status === 409);
      expect(accepted).toHaveLength(5);
      expect(refused).toHaveLength(25);
      for (const r of refused) expect(await r.text()).toBe('{"error":"sold_out"}');
      const bodies = (await Promise.all(accepted.map((r) => r.json()))) as { ticketId: string; code: string }[];
      expect(new Set(bodies.map((b) => b.ticketId)).size).toBe(5);
      expect(new Set(bodies.map((b) => b.code)).size).toBe(5);
      const state = await stateOf(id);
      expect(state.reserved).toBe(5);
      expect(state.tickets).toHaveLength(5);
    });
  }

  it("rajada mista vitrine + API não passa da lotação", async () => {
    const id = await newEvent(3);
    const buyers = await getDb()
      .insert(users)
      .values(
        Array.from({ length: 10 }, (_, i) => ({
          id: `usr_buyer${String(i).padStart(11, "0")}`,
          name: `Comprador ${i}`,
          email: `comprador${i}@example.com`,
          passwordHash: "x",
          role: "participant" as const,
        })),
      )
      .returning({ id: users.id, email: users.email });
    const storefront = buyers.map((b) =>
      purchaseTicket({ eventId: id, channel: "storefront", buyerUserId: b.id, buyerEmail: b.email, cardNumber: "4000000000000001" }).then((r) => r.ok),
    );
    const api = Array.from({ length: 10 }, (_, i) => post(id, i + 1).then((r) => r.status === 202));
    const results = await Promise.all([...storefront, ...api]);
    expect(results.filter(Boolean)).toHaveLength(3);
    const state = await stateOf(id);
    expect(state.reserved).toBe(3);
    expect(state.tickets).toHaveLength(3);
  });
});
