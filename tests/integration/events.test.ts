import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { events, users } from "@/db/schema";
import type { EventInput } from "@/lib/validation";
import {
  cancelEvent,
  createEvent,
  getEventForOrganizer,
  listEventsByOrganizer,
  publishEvent,
  updateEvent,
} from "@/server/events/events";
import { truncateAll } from "./helpers";

const ORG_A = "usr_orgaorgaorgaorga";
const ORG_B = "usr_orgborgborgborgb";

function input(patch: Partial<EventInput> = {}): EventInput {
  return {
    name: "Show de Teste",
    startsAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    venue: "Bar Teste",
    capacity: 2,
    priceCents: 10000,
    ...patch,
  };
}

async function row(id: string) {
  const [r] = await getDb().select().from(events).where(eq(events.id, id));
  return r!;
}

describe("events", () => {
  beforeEach(async () => {
    await truncateAll();
    await getDb()
      .insert(users)
      .values([
        { id: ORG_A, name: "A", email: "a@example.com", passwordHash: "x", role: "organizer" },
        { id: ORG_B, name: "B", email: "b@example.com", passwordHash: "x", role: "organizer" },
      ]);
  });

  it("createEvent grava draft com reserved 0", async () => {
    const event = await createEvent(ORG_A, input());
    expect(event.id).toMatch(/^evt_[a-z2-7]{16}$/);
    const r = await row(event.id);
    expect(r.status).toBe("draft");
    expect(r.reserved).toBe(0);
    expect(r.priceCents).toBe(10000);
    expect(r.publishedAt).toBeNull();
    expect(r.cancelledAt).toBeNull();
  });

  it("listEventsByOrganizer não devolve eventos de outro organizador", async () => {
    const a1 = await createEvent(ORG_A, input({ startsAt: new Date(Date.now() + 5 * 86400000) }));
    const a2 = await createEvent(ORG_A, input({ startsAt: new Date(Date.now() + 2 * 86400000) }));
    await createEvent(ORG_B, input());
    const list = await listEventsByOrganizer(ORG_A);
    expect(list.map((e) => e.id)).toEqual([a2.id, a1.id]);
  });

  it("getEventForOrganizer devolve null para não dono", async () => {
    const a = await createEvent(ORG_A, input());
    expect(await getEventForOrganizer(ORG_B, a.id)).toBeNull();
    expect(await getEventForOrganizer(ORG_A, "evt_inexistente0000")).toBeNull();
    expect((await getEventForOrganizer(ORG_A, a.id))?.id).toBe(a.id);
  });

  it("updateEvent aceita aumento e redução até reserved", async () => {
    const a = await createEvent(ORG_A, input());
    expect((await updateEvent(ORG_A, a.id, input({ capacity: 3 }))).ok).toBe(true);
    expect((await row(a.id)).capacity).toBe(3);
    expect((await updateEvent(ORG_A, a.id, input({ capacity: 1 }))).ok).toBe(true);
    expect((await row(a.id)).capacity).toBe(1);
    await getDb().update(events).set({ capacity: 3, reserved: 2 }).where(eq(events.id, a.id));
    expect((await updateEvent(ORG_A, a.id, input({ capacity: 2 }))).ok).toBe(true);
    expect((await row(a.id)).capacity).toBe(2);
  });

  it("updateEvent recusa lotação abaixo de reserved", async () => {
    const a = await createEvent(ORG_A, input({ capacity: 3 }));
    await getDb().update(events).set({ reserved: 2 }).where(eq(events.id, a.id));
    const result = await updateEvent(ORG_A, a.id, input({ capacity: 1, name: "Outro" }));
    expect(result).toEqual({ ok: false, reason: "capacity_below_reserved" });
    const r = await row(a.id);
    expect(r.capacity).toBe(3);
    expect(r.name).toBe("Show de Teste");
  });

  it("updateEvent recusa evento cancelado", async () => {
    const a = await createEvent(ORG_A, input());
    await publishEvent(ORG_A, a.id);
    await cancelEvent(ORG_A, a.id);
    const result = await updateEvent(ORG_A, a.id, input({ name: "Reaberto" }));
    expect(result).toEqual({ ok: false, reason: "cancelled" });
    expect((await row(a.id)).name).toBe("Show de Teste");
  });

  it("updateEvent de outro organizador não altera", async () => {
    const a = await createEvent(ORG_A, input());
    const result = await updateEvent(ORG_B, a.id, input({ name: "Invadido" }));
    expect(result).toEqual({ ok: false, reason: "not_found" });
    expect((await row(a.id)).name).toBe("Show de Teste");
    expect(await cancelEvent(ORG_B, a.id)).toEqual({ ok: false, reason: "not_found" });
    expect(await publishEvent(ORG_B, a.id)).toEqual({ ok: false, reason: "not_found" });
    expect((await row(a.id)).status).toBe("draft");
  });

  it("publishEvent só a partir de draft", async () => {
    const a = await createEvent(ORG_A, input());
    const published = await publishEvent(ORG_A, a.id);
    expect(published.ok).toBe(true);
    const r = await row(a.id);
    expect(r.status).toBe("published");
    expect(r.publishedAt).not.toBeNull();
    expect(await publishEvent(ORG_A, a.id)).toEqual({ ok: false, reason: "invalid_state" });
    await cancelEvent(ORG_A, a.id);
    expect(await publishEvent(ORG_A, a.id)).toEqual({ ok: false, reason: "cancelled" });
    expect((await row(a.id)).status).toBe("cancelled");
  });

  it("cancelEvent só a partir de published e grava cancelled_at", async () => {
    const a = await createEvent(ORG_A, input());
    expect(await cancelEvent(ORG_A, a.id)).toEqual({ ok: false, reason: "invalid_state" });
    expect((await row(a.id)).status).toBe("draft");
    await publishEvent(ORG_A, a.id);
    const cancelled = await cancelEvent(ORG_A, a.id);
    expect(cancelled.ok).toBe(true);
    if (cancelled.ok) expect(cancelled.settlement).toEqual({ refunded: 0, cancelled: 0 });
    const r = await row(a.id);
    expect(r.status).toBe("cancelled");
    expect(r.cancelledAt).not.toBeNull();
    expect(r.reserved).toBe(0);
    expect(await cancelEvent(ORG_A, a.id)).toEqual({ ok: false, reason: "cancelled" });
  });

  it("cancelEvent e updateEvent concorrentes", async () => {
    for (let i = 0; i < 10; i++) {
      const a = await createEvent(ORG_A, input());
      await publishEvent(ORG_A, a.id);
      const [, updated] = await Promise.all([
        cancelEvent(ORG_A, a.id),
        updateEvent(ORG_A, a.id, input({ name: "Tardio" })),
      ]);
      const r = await row(a.id);
      expect(r.status).toBe("cancelled");
      // A edição só pode ter entrado se chegou antes do cancelamento.
      if (!updated.ok) expect(r.name).toBe("Show de Teste");
      const late = await updateEvent(ORG_A, a.id, input({ name: "Mais tardio" }));
      expect(late).toEqual({ ok: false, reason: "cancelled" });
    }
  });

  it("o banco recusa reserved acima da lotação", async () => {
    const a = await createEvent(ORG_A, input({ capacity: 2 }));
    await expect(
      getDb().execute(sql`UPDATE events SET reserved = 3 WHERE id = ${a.id}`),
    ).rejects.toThrow();
  });
});
