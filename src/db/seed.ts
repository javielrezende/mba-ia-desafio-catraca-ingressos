import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { daysFromNowAt } from "../lib/datetime";
import { sha256Hex } from "../lib/hash";
import { newId } from "../lib/ids";
import { hashPassword } from "../server/auth/password";
import { closeDb, getDb, type Db } from "./client";
import { events, partnerKeys, users, type EventStatus, type Role } from "./schema";

export const SEED_ACCOUNTS: ReadonlyArray<{
  handle: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}> = [
  {
    handle: "org-a",
    name: "Ana Organizadora",
    email: "organizador.a@catraca.local",
    password: "catraca-org-a",
    role: "organizer",
  },
  {
    handle: "org-b",
    name: "Bruno Organizador",
    email: "organizador.b@catraca.local",
    password: "catraca-org-b",
    role: "organizer",
  },
  {
    handle: "paula",
    name: "Paula Participante",
    email: "participante@catraca.local",
    password: "catraca-participante",
    role: "participant",
  },
];

export const SEED_PARTNER_KEY = {
  name: "Parceiro da seed",
  key: "catraca-partner-key-dev",
} as const;

/**
 * Eventos de exemplo da área de organizador (estado de partida dos itens do contrato da F02).
 * As datas são relativas ao momento da seed ("daqui a N dias às HH:mm", fuso do app). Ids fixos:
 * rodar a seed de novo devolve cada evento exatamente a este estado.
 */
export const SEED_EVENTS: ReadonlyArray<{
  handle: string;
  id: string;
  owner: "org-a" | "org-b";
  name: string;
  venue: string;
  daysFromNow: number;
  hour: number;
  capacity: number;
  priceCents: number;
  status: EventStatus;
  reserved: number;
}> = [
  {
    handle: "evt-a-rascunho",
    id: "evt_seedarascunho",
    owner: "org-a",
    name: "Ensaio da Ana",
    venue: "Teatro Municipal",
    daysFromNow: 30,
    hour: 20,
    capacity: 2,
    priceCents: 10000,
    status: "draft",
    reserved: 0,
  },
  {
    handle: "evt-a-publicado",
    id: "evt_seedapublicado",
    owner: "org-a",
    name: "Show da Ana",
    venue: "Bar do Centro",
    daysFromNow: 30,
    hour: 21,
    capacity: 2,
    priceCents: 10000,
    status: "published",
    reserved: 0,
  },
  {
    handle: "evt-a-cancelado",
    id: "evt_seedacancelado",
    owner: "org-a",
    name: "Festa Suspensa",
    venue: "Clube da Esquina",
    daysFromNow: 45,
    hour: 22,
    capacity: 5,
    priceCents: 3000,
    status: "cancelled",
    reserved: 0,
  },
  {
    handle: "evt-a-ocupado",
    id: "evt_seedaocupado",
    owner: "org-a",
    name: "Meetup Lotado",
    venue: "Coworking Central",
    daysFromNow: 20,
    hour: 19,
    capacity: 3,
    priceCents: 2000,
    status: "published",
    reserved: 2,
  },
  {
    handle: "evt-b-publicado",
    id: "evt_seedbpublicado",
    owner: "org-b",
    name: "Workshop do Bruno",
    venue: "Sala Dois",
    daysFromNow: 40,
    hour: 10,
    capacity: 10,
    priceCents: 5000,
    status: "published",
    reserved: 0,
  },
];

/**
 * Seed idempotente: upsert das contas por e-mail, da chave de parceiro pelo hash e dos eventos de
 * exemplo pelo id (que voltam ao estado declarado em `SEED_EVENTS`).
 */
export async function seed(db: Db = getDb(), now: Date = new Date()): Promise<void> {
  const accountIds = new Map<string, string>();
  for (const account of SEED_ACCOUNTS) {
    const passwordHash = await hashPassword(account.password);
    const [row] = await db
      .insert(users)
      .values({
        id: newId("usr"),
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          name: sql`excluded.name`,
          role: sql`excluded.role`,
          passwordHash: sql`excluded.password_hash`,
        },
      })
      .returning({ id: users.id });
    accountIds.set(account.handle, row!.id);
  }

  await db
    .insert(partnerKeys)
    .values({
      id: newId("pk"),
      name: SEED_PARTNER_KEY.name,
      keyHash: sha256Hex(SEED_PARTNER_KEY.key),
    })
    .onConflictDoUpdate({
      target: partnerKeys.keyHash,
      set: { name: sql`excluded.name` },
    });

  for (const event of SEED_EVENTS) {
    const values = {
      id: event.id,
      organizerId: accountIds.get(event.owner)!,
      name: event.name,
      venue: event.venue,
      startsAt: daysFromNowAt(event.daysFromNow, event.hour, 0, now),
      capacity: event.capacity,
      reserved: event.reserved,
      priceCents: event.priceCents,
      status: event.status,
      publishedAt: event.status === "draft" ? null : now,
      cancelledAt: event.status === "cancelled" ? now : null,
      updatedAt: now,
    };
    const { id: _id, ...updatable } = values;
    void _id;
    await db.insert(events).values(values).onConflictDoUpdate({ target: events.id, set: updatable });
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  seed()
    .then(async () => {
      console.log("seed concluída");
      await closeDb();
    })
    .catch(async (error: unknown) => {
      console.error("erro na seed:", error);
      await closeDb().catch(() => {});
      process.exit(1);
    });
}
