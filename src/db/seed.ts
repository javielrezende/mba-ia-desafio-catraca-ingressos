import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, inArray, notInArray, sql } from "drizzle-orm";
import { daysFromNowAt } from "../lib/datetime";
import { sha256Hex } from "../lib/hash";
import { newId } from "../lib/ids";
import { hashPassword } from "../server/auth/password";
import { closeDb, getDb, type Db } from "./client";
import {
  events,
  partnerKeys,
  tickets,
  users,
  type EventStatus,
  type Role,
  type TicketStatus,
} from "./schema";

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
  },
  {
    handle: "evt-a-esgotado",
    id: "evt_seedaesgotado",
    owner: "org-a",
    name: "Sessão Esgotada",
    venue: "Cine Pequeno",
    daysFromNow: 25,
    hour: 20,
    capacity: 1,
    priceCents: 4000,
    status: "published",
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
  },
];

export const SEED_BUYER_EMAIL = "comprador.seed@catraca.local";

/**
 * Ingressos dos eventos de exemplo (A-03): vendidos pelo canal de parceiros, confirmados. São eles
 * que respondem pelas vagas ocupadas (`reserved`) de cada evento de exemplo.
 */
export const SEED_TICKETS: ReadonlyArray<{
  id: string;
  eventId: string;
  code: string;
  status: TicketStatus;
  priceCents: number;
  cardLast4: string;
}> = [
  { id: "tkt_seedmeetup1", eventId: "evt_seedaocupado", code: "SEEDMTA2", status: "confirmed", priceCents: 2000, cardLast4: "0001" },
  { id: "tkt_seedmeetup2", eventId: "evt_seedaocupado", code: "SEEDMTB3", status: "confirmed", priceCents: 2000, cardLast4: "0001" },
  { id: "tkt_seedesgotado1", eventId: "evt_seedaesgotado", code: "SEEDESG4", status: "confirmed", priceCents: 4000, cardLast4: "0001" },
];

/** Vagas ocupadas de um evento de exemplo = ingressos declarados pendentes ou confirmados. */
export function seedReserved(eventId: string): number {
  return SEED_TICKETS.filter(
    (t) => t.eventId === eventId && (t.status === "pending" || t.status === "confirmed"),
  ).length;
}

/**
 * Seed idempotente: upsert das contas por e-mail, da chave de parceiro pelo hash, dos eventos de
 * exemplo pelo id (que voltam ao estado declarado em `SEED_EVENTS`) e dos ingressos de exemplo
 * (os ingressos não declarados dos eventos de exemplo são removidos, A-11).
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
      reserved: seedReserved(event.id),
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

  const seedEventIds = SEED_EVENTS.map((e) => e.id);
  const seedTicketIds = SEED_TICKETS.map((t) => t.id);
  await db
    .delete(tickets)
    .where(and(inArray(tickets.eventId, seedEventIds), notInArray(tickets.id, seedTicketIds)));
  for (const ticket of SEED_TICKETS) {
    const values = {
      id: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      channel: "api" as const,
      buyerUserId: null,
      buyerEmail: SEED_BUYER_EMAIL,
      status: ticket.status,
      priceCents: ticket.priceCents,
      cardLast4: ticket.cardLast4,
      gatewayOutcome: "approve" as const,
      gatewayDueAt: now,
      purchasedAt: now,
      resolvedAt: ticket.status === "pending" ? null : now,
      // Os ingressos de exemplo voltam sem check-in a cada execução da seed (F05, A-09).
      checkedInAt: null,
    };
    const { id: _id, ...updatable } = values;
    void _id;
    await db.insert(tickets).values(values).onConflictDoUpdate({ target: tickets.id, set: updatable });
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
