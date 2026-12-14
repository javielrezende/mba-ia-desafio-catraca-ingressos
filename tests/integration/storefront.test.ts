import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, users } from "@/db/schema";
import { getEventOnSale, listEventsOnSale } from "@/server/storefront/storefront";
import { listStorefrontTicketsForUser, purchaseTicket } from "@/server/tickets/tickets";
import { truncateAll } from "./helpers";

const ORG = "usr_orgaorgaorgaorga";
const PAULA = "usr_paulapaulapaula1";
const OTHER = "usr_otherotherother1";
const day = 86400_000;

describe("storefront", () => {
  beforeEach(async () => {
    await truncateAll();
    const db = getDb();
    await db.insert(users).values([
      { id: ORG, name: "Org", email: "org@example.com", passwordHash: "x", role: "organizer" },
      { id: PAULA, name: "Paula", email: "paula@example.com", passwordHash: "x", role: "participant" },
      { id: OTHER, name: "Outra", email: "outra@example.com", passwordHash: "x", role: "participant" },
    ]);
    const base = { organizerId: ORG, venue: "Local", capacity: 2, priceCents: 1000 };
    await db.insert(events).values([
      { ...base, id: "evt_later", name: "Depois", startsAt: new Date(Date.now() + 40 * day), status: "published", publishedAt: new Date() },
      { ...base, id: "evt_sooner", name: "Antes", startsAt: new Date(Date.now() + 20 * day), status: "published", publishedAt: new Date() },
      { ...base, id: "evt_draft", name: "Rascunho", startsAt: new Date(Date.now() + 10 * day), status: "draft" },
      { ...base, id: "evt_cancel", name: "Cancelado", startsAt: new Date(Date.now() + 10 * day), status: "cancelled", publishedAt: new Date(), cancelledAt: new Date() },
    ]);
  });

  it("listEventsOnSale só publicados, por data", async () => {
    const list = await listEventsOnSale();
    expect(list.map((e) => e.id)).toEqual(["evt_sooner", "evt_later"]);
  });

  it("getEventOnSale devolve null fora de published", async () => {
    expect((await getEventOnSale("evt_sooner"))?.name).toBe("Antes");
    expect(await getEventOnSale("evt_draft")).toBeNull();
    expect(await getEventOnSale("evt_cancel")).toBeNull();
    expect(await getEventOnSale("evt_nope")).toBeNull();
    expect(await getEventOnSale("")).toBeNull();
  });

  it("canal api grava só e-mail e não aparece em Meus ingressos; outro participante também não", async () => {
    await purchaseTicket({ eventId: "evt_sooner", channel: "api", buyerEmail: "paula@example.com", cardNumber: "4000000000000001" });
    await purchaseTicket({ eventId: "evt_sooner", channel: "storefront", buyerUserId: OTHER, buyerEmail: "outra@example.com", cardNumber: "4000000000000001" });
    expect(await listStorefrontTicketsForUser(PAULA)).toHaveLength(0);
    const first = await purchaseTicket({ eventId: "evt_later", channel: "storefront", buyerUserId: PAULA, buyerEmail: "paula@example.com", cardNumber: "4000000000000001" }, { now: new Date(Date.now() - 1000) });
    const second = await purchaseTicket({ eventId: "evt_later", channel: "storefront", buyerUserId: PAULA, buyerEmail: "paula@example.com", cardNumber: "4000000000000003" });
    const mine = await listStorefrontTicketsForUser(PAULA);
    expect(mine.map((t) => t.id)).toEqual([second.ok && second.ticket.id, first.ok && first.ticket.id]);
    expect(mine[0]).toMatchObject({ eventName: "Depois", status: "pending", priceCents: 1000 });
  });
});
