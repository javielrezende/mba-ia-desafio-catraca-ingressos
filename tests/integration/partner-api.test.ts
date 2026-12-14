import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as listGET } from "@/app/api/partner/events/route";
import { POST as purchasePOST } from "@/app/api/partner/events/[eventId]/purchases/route";
import { GET as ticketGET } from "@/app/api/partner/tickets/[ticketId]/route";
import { getDb } from "@/db/client";
import { events, tickets, users } from "@/db/schema";
import { parseLocalDateTime } from "@/lib/datetime";
import { resolveDuePayments } from "@/server/gateway/worker";
import { purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG = "usr_orgaorgaorgaorga";
const PAULA = "usr_paulapaulapaula1";
const day = 86400_000;
const VALID = { buyerEmail: "ana@example.com", cardNumber: "4000000000000001" };

async function insertEvent(patch: Partial<typeof events.$inferInsert> = {}): Promise<string> {
  const id = patch.id ?? `evt_${Math.random().toString(36).slice(2, 18).padEnd(16, "a")}`;
  await getDb()
    .insert(events)
    .values({
      id,
      organizerId: ORG,
      name: "Evento",
      venue: "Local",
      startsAt: new Date(Date.now() + 30 * day),
      capacity: 2,
      priceCents: 10000,
      status: "published",
      publishedAt: new Date(),
      ...patch,
    });
  return id;
}

function post(eventId: string, body: unknown, raw = false): Promise<Response> {
  const request = new Request(`http://localhost/api/partner/events/${eventId}/purchases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : raw ? (body as string) : JSON.stringify(body),
  });
  return purchasePOST(request, { params: Promise.resolve({ eventId }) });
}

function lookup(ticketId: string): Promise<Response> {
  return ticketGET(new Request(`http://localhost/api/partner/tickets/${ticketId}`), {
    params: Promise.resolve({ ticketId }),
  });
}

async function ticketsOf(eventId: string) {
  return getDb().select().from(tickets).where(eq(tickets.eventId, eventId));
}

async function reservedOf(eventId: string) {
  const [row] = await getDb().select({ reserved: events.reserved }).from(events).where(eq(events.id, eventId));
  return row!.reserved;
}

describe("API de parceiros", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb()
      .insert(users)
      .values([
        { id: ORG, name: "Org", email: "org@example.com", passwordHash: "x", role: "organizer" },
        { id: PAULA, name: "Paula", email: "participante@catraca.local", passwordHash: "x", role: "participant" },
      ]);
  });

  it("GET events lista só publicados com as cinco chaves", async () => {
    await insertEvent({ id: "evt_later", name: "Depois", startsAt: parseLocalDateTime("2027-02-10T10:00")! });
    await insertEvent({ id: "evt_sooner", name: "Antes", startsAt: parseLocalDateTime("2027-01-15T21:00")!, priceCents: 2000 });
    await insertEvent({ id: "evt_full", name: "Cheio", capacity: 1, reserved: 1, startsAt: parseLocalDateTime("2027-03-01T20:00")! });
    await insertEvent({ id: "evt_draft", name: "Rascunho", status: "draft", publishedAt: null });
    await insertEvent({ id: "evt_cancel", name: "Cancelado", status: "cancelled", cancelledAt: new Date() });

    const response = await listGET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as Record<string, unknown>[];
    expect(body.map((e) => e.id)).toEqual(["evt_sooner", "evt_later", "evt_full"]);
    for (const item of body) {
      expect(Object.keys(item)).toEqual(["id", "name", "startsAt", "priceCents", "availableSeats"]);
    }
    expect(body[0]).toEqual({
      id: "evt_sooner",
      name: "Antes",
      startsAt: "2027-01-15T21:00:00-03:00",
      priceCents: 2000,
      availableSeats: 2,
    });
    expect(body[1]!.startsAt).toBe("2027-02-10T10:00:00-03:00");
    expect(body[2]!.availableSeats).toBe(0);
  });

  it("GET events: availableSeats igual a capacity - reserved", async () => {
    await insertEvent({ id: "evt_partial", capacity: 3, reserved: 1 });
    const body = (await (await listGET()).json()) as { availableSeats: number }[];
    expect(body[0]!.availableSeats).toBe(2);
  });

  it("POST purchases 202 com ticketId, code e pending", async () => {
    const id = await insertEvent();
    const response = await post(id, VALID);
    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as Record<string, string>;
    expect(Object.keys(body)).toEqual(["ticketId", "code", "status"]);
    expect(body.status).toBe("pending");
    expect(body.code).toMatch(/^[A-Z0-9]{8}$/);
    const [t] = await ticketsOf(id);
    expect(t).toMatchObject({ id: body.ticketId, code: body.code, channel: "api", buyerUserId: null, status: "pending" });
    expect(await reservedOf(id)).toBe(1);
  });

  it("POST purchases com cartão 0003 responde na hora", async () => {
    const id = await insertEvent();
    const started = Date.now();
    const response = await post(id, { ...VALID, cardNumber: "4000000000000003" });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(response.status).toBe(202);
  });

  it("POST purchases normaliza o e-mail e não vincula conta", async () => {
    const id = await insertEvent();
    const response = await post(id, { buyerEmail: "  Participante@Catraca.LOCAL ", cardNumber: "4000000000000001" });
    expect(response.status).toBe(202);
    const [t] = await ticketsOf(id);
    expect(t!.buyerEmail).toBe("participante@catraca.local");
    expect(t!.buyerUserId).toBeNull();
  });

  it("POST purchases 422 para cada corpo inválido", async () => {
    const id = await insertEvent();
    const bodies: [unknown, boolean][] = [
      [{ buyerEmail: "ana@example.com", cardNumber: "123" }, false],
      [{ buyerEmail: "ana@example.com", cardNumber: "400000000000001" }, false],
      [{ buyerEmail: "ana@example.com", cardNumber: "4000 0000 0000 0001" }, false],
      [{ buyerEmail: "ana-example.com", cardNumber: "4000000000000001" }, false],
      [{ cardNumber: "4000000000000001" }, false],
      [{ buyerEmail: "ana@example.com" }, false],
      [{ buyerEmail: null, cardNumber: "4000000000000001" }, false],
      [[], false],
      [42, false],
      ['{"buyerEmail":', true],
      ["", true],
      [undefined, false],
      [JSON.stringify({ ...VALID, pad: "x".repeat(17 * 1024) }), true],
    ];
    for (const [body, raw] of bodies) {
      const response = await post(id, body, raw);
      expect(response.status, JSON.stringify(body)?.slice(0, 60)).toBe(422);
      expect(await response.text()).toBe('{"error":"invalid_request"}');
    }
    expect(await ticketsOf(id)).toHaveLength(0);
    expect(await reservedOf(id)).toBe(0);
  });

  it("POST purchases 422 tem precedência sobre evento inexistente", async () => {
    const response = await post("evt_inexistente0000", { buyerEmail: "ana@example.com", cardNumber: "123" });
    expect(response.status).toBe(422);
    expect(await response.text()).toBe('{"error":"invalid_request"}');
  });

  it("POST purchases 422 tem precedência sobre esgotado", async () => {
    const id = await insertEvent({ capacity: 1, reserved: 1 });
    const response = await post(id, { buyerEmail: "ana@example.com", cardNumber: "123" });
    expect(response.status).toBe(422);
  });

  it("POST purchases 404 para inexistente, rascunho e cancelado", async () => {
    const draft = await insertEvent({ status: "draft", publishedAt: null });
    const cancelled = await insertEvent({ status: "cancelled", cancelledAt: new Date() });
    for (const id of ["evt_inexistente0000", draft, cancelled, "x".repeat(101)]) {
      const response = await post(id, VALID);
      expect(response.status, id).toBe(404);
      expect(await response.text()).toBe('{"error":"event_not_available"}');
    }
    expect(await ticketsOf(draft)).toHaveLength(0);
    expect(await ticketsOf(cancelled)).toHaveLength(0);
  });

  it("POST purchases 404 tem precedência sobre esgotado", async () => {
    const id = await insertEvent({ capacity: 1, reserved: 1, status: "cancelled", cancelledAt: new Date() });
    const response = await post(id, VALID);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('{"error":"event_not_available"}');
  });

  it("POST purchases 409 sem vaga", async () => {
    const id = await insertEvent({ capacity: 1, reserved: 1 });
    const response = await post(id, VALID);
    expect(response.status).toBe(409);
    expect(await response.text()).toBe('{"error":"sold_out"}');
    expect(await ticketsOf(id)).toHaveLength(0);
  });

  it("GET tickets devolve ingresso de qualquer canal", async () => {
    const id = await insertEvent();
    const api = (await (await post(id, VALID)).json()) as { ticketId: string; code: string };
    const response = await lookup(api.ticketId);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe(
      JSON.stringify({ ticketId: api.ticketId, code: api.code, eventId: id, status: "pending", checkedIn: false }),
    );

    const store = await purchaseTicket({ eventId: id, channel: "storefront", buyerUserId: PAULA, buyerEmail: "participante@catraca.local", cardNumber: "4000000000000003" });
    if (!store.ok) throw new Error("compra da vitrine falhou");
    const body = (await (await lookup(store.ticket.id)).json()) as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["ticketId", "code", "eventId", "status", "checkedIn"]);
    expect(body).toMatchObject({ ticketId: store.ticket.id, code: store.ticket.code, eventId: id, status: "pending", checkedIn: false });
  });

  it("GET tickets reflete o pagamento resolvido e checked_in_at", async () => {
    const id = await insertEvent();
    const api = (await (await post(id, VALID)).json()) as { ticketId: string };
    await resolveDuePayments(new Date(Date.now() + 10 * 60_000));
    let body = (await (await lookup(api.ticketId)).json()) as Record<string, unknown>;
    expect(body.status).toBe("confirmed");
    expect(body.checkedIn).toBe(false);
    await getDb().update(tickets).set({ checkedInAt: new Date() }).where(eq(tickets.id, api.ticketId));
    body = (await (await lookup(api.ticketId)).json()) as Record<string, unknown>;
    expect(body.checkedIn).toBe(true);
  });

  it("GET tickets 404 para inexistente", async () => {
    for (const id of ["tkt_inexistente0000", "x".repeat(101)]) {
      const response = await lookup(id);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe('{"error":"ticket_not_found"}');
    }
  });
});
