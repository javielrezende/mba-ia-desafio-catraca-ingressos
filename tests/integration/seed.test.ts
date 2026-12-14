import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, partnerKeys, tickets, users } from "@/db/schema";
import { SEED_ACCOUNTS, SEED_EVENTS, SEED_PARTNER_KEY, SEED_TICKETS, seed } from "@/db/seed";
import { formatDateTime } from "@/lib/datetime";
import { resetDatabase } from "@/db/reset";
import { sha256Hex } from "@/lib/hash";
import { verifyPassword } from "@/server/auth/password";
import { truncateAll } from "./helpers";

describe("seed", () => {
  beforeAll(async () => {
    await truncateAll();
  });

  it("seed roda duas vezes sem duplicar", async () => {
    await seed();
    await seed();
    const db = getDb();
    const all = await db.select().from(users);
    expect(all).toHaveLength(3);
    for (const account of SEED_ACCOUNTS) {
      const rows = all.filter((u) => u.email === account.email);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.role).toBe(account.role);
      expect(rows[0]!.name).toBe(account.name);
    }
    const keys = await db.select().from(partnerKeys);
    expect(keys).toHaveLength(1);
    expect(keys[0]!.keyHash).toBe(sha256Hex(SEED_PARTNER_KEY.key));
  });

  it("seed reaplica a senha documentada", async () => {
    const db = getDb();
    await db.update(users).set({ passwordHash: "x", role: "participant" }).where(eq(users.email, SEED_ACCOUNTS[0]!.email));
    await seed();
    for (const account of SEED_ACCOUNTS) {
      const [row] = await db.select().from(users).where(eq(users.email, account.email));
      expect(row!.role).toBe(account.role);
      expect(await verifyPassword(account.password, row!.passwordHash)).toBe(true);
    }
  });

  it("seed cria os eventos de exemplo e os devolve ao estado declarado", async () => {
    const db = getDb();
    const now = new Date("2026-12-14T01:00:00.000Z");
    await seed(db, now);
    await db.update(events).set({ name: "Alterado", status: "cancelled", cancelledAt: new Date() }).where(eq(events.id, "evt_seedapublicado"));
    await seed(db, now);
    const all = await db.select().from(events);
    expect(all).toHaveLength(SEED_EVENTS.length);
    const [orgA] = await db.select().from(users).where(eq(users.email, "organizador.a@catraca.local"));
    const [orgB] = await db.select().from(users).where(eq(users.email, "organizador.b@catraca.local"));
    const byId = new Map(all.map((e) => [e.id, e]));
    const pub = byId.get("evt_seedapublicado")!;
    expect(pub).toMatchObject({ name: "Show da Ana", venue: "Bar do Centro", status: "published", capacity: 2, priceCents: 10000, reserved: 0, organizerId: orgA!.id, cancelledAt: null });
    expect(formatDateTime(pub.startsAt)).toBe("12/01/2027 21:00");
    expect(byId.get("evt_seedarascunho")).toMatchObject({ status: "draft", publishedAt: null, organizerId: orgA!.id });
    expect(byId.get("evt_seedacancelado")!.cancelledAt).not.toBeNull();
    expect(byId.get("evt_seedaocupado")).toMatchObject({ capacity: 3, reserved: 2, status: "published" });
    expect(byId.get("evt_seedbpublicado")).toMatchObject({ name: "Workshop do Bruno", organizerId: orgB!.id });
  });

  it("seed: reserved igual a ingressos declarados e re-seed restaura", async () => {
    const db = getDb();
    await seed(db);
    const [paula] = await db.select().from(users).where(eq(users.email, "participante@catraca.local"));
    // Compra extra num evento de exemplo e um ingresso declarado alterado.
    await db.update(events).set({ capacity: 5, reserved: 3 }).where(eq(events.id, "evt_seedaocupado"));
    await db.insert(tickets).values({
      id: "tkt_extraextraextra1",
      code: "EXTRAAA2",
      eventId: "evt_seedaocupado",
      channel: "storefront",
      buyerUserId: paula!.id,
      buyerEmail: paula!.email,
      status: "pending",
      priceCents: 2000,
      cardLast4: "0001",
      gatewayOutcome: "approve",
      gatewayDueAt: new Date(),
    });
    await db.update(tickets).set({ status: "declined" }).where(eq(tickets.id, "tkt_seedmeetup1"));
    await seed(db);

    const all = await db.select().from(tickets);
    expect(all.map((t) => t.id).sort()).toEqual(SEED_TICKETS.map((t) => t.id).sort());
    for (const t of all) {
      expect(t).toMatchObject({ channel: "api", buyerUserId: null, buyerEmail: "comprador.seed@catraca.local", status: "confirmed" });
    }
    expect(all.map((t) => t.code).sort()).toEqual(["SEEDESG4", "SEEDMTA2", "SEEDMTB3"]);
    const [ocupado] = await db.select().from(events).where(eq(events.id, "evt_seedaocupado"));
    expect(ocupado).toMatchObject({ capacity: 3, reserved: 2 });
    const [esgotado] = await db.select().from(events).where(eq(events.id, "evt_seedaesgotado"));
    expect(esgotado).toMatchObject({ name: "Sessão Esgotada", venue: "Cine Pequeno", capacity: 1, reserved: 1, priceCents: 4000, status: "published" });
    const [publicado] = await db.select().from(events).where(eq(events.id, "evt_seedapublicado"));
    expect(publicado!.reserved).toBe(0);
  });

  it("db:reset limpa as tabelas e semeia de novo", async () => {
    const db = getDb();
    await db.insert(users).values({
      id: "usr_extraextraextra1",
      name: "Extra",
      email: "extra@example.com",
      passwordHash: "x",
      role: "participant",
    });
    await resetDatabase();
    const all = await db.select().from(users);
    expect(all.map((u) => u.email).sort()).toEqual(SEED_ACCOUNTS.map((a) => a.email).sort());
  });

  it("seed devolve ingressos de exemplo sem check-in", async () => {
    const db = getDb();
    await seed();
    await db.update(tickets).set({ checkedInAt: new Date() });
    await seed();
    const rows = await db.select().from(tickets);
    for (const t of SEED_TICKETS) {
      const row = rows.find((r) => r.id === t.id);
      expect(row!.checkedInAt).toBeNull();
    }
  });
});
