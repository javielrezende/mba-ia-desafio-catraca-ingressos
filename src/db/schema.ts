import { sql } from "drizzle-orm";
import {
  char,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const ROLES = ["participant", "organizer"] as const;
export type Role = (typeof ROLES)[number];

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<Role>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_key").on(t.email),
    check("users_role_check", sql`${t.role} IN ('participant','organizer')`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    tokenHash: char("token_hash", { length: 64 }).notNull(),
    userId: text("user_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_key").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
    foreignKey({ name: "sessions_user_id_fkey", columns: [t.userId], foreignColumns: [users.id] })
      .onDelete("cascade"),
  ],
);

export const partnerKeys = pgTable(
  "partner_keys",
  {
    id: text("id").primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    keyHash: char("key_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("partner_keys_key_hash_key").on(t.keyHash)],
);

export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    organizerId: text("organizer_id").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    venue: varchar("venue", { length: 200 }).notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    capacity: integer("capacity").notNull(),
    /** Vagas ocupadas (pendentes + confirmados). Movido pela F03 com UPDATE condicional atômico. */
    reserved: integer("reserved").notNull().default(0),
    priceCents: integer("price_cents").notNull(),
    status: text("status").$type<EventStatus>().notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ name: "events_organizer_id_fkey", columns: [t.organizerId], foreignColumns: [users.id] })
      .onDelete("restrict"),
    index("events_organizer_starts_idx").on(t.organizerId, t.startsAt),
    index("events_status_starts_idx").on(t.status, t.startsAt),
    check("events_status_check", sql`${t.status} IN ('draft','published','cancelled')`),
    check("events_capacity_check", sql`${t.capacity} >= 1`),
    check("events_price_check", sql`${t.priceCents} > 0`),
    check("events_reserved_check", sql`${t.reserved} >= 0 AND ${t.reserved} <= ${t.capacity}`),
    check(
      "events_cancelled_at_check",
      sql`(${t.status} = 'cancelled') = (${t.cancelledAt} IS NOT NULL)`,
    ),
  ],
);

export type Event = typeof events.$inferSelect;

export const TICKET_STATUSES = ["pending", "confirmed", "declined", "cancelled", "refunded"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_CHANNELS = ["storefront", "api"] as const;
export type TicketChannel = (typeof TICKET_CHANNELS)[number];

export const GATEWAY_OUTCOMES = ["approve", "decline"] as const;
export type GatewayOutcome = (typeof GATEWAY_OUTCOMES)[number];

export const tickets = pgTable(
  "tickets",
  {
    id: text("id").primaryKey(),
    code: char("code", { length: 8 }).notNull(),
    eventId: text("event_id").notNull(),
    channel: text("channel").$type<TicketChannel>().notNull(),
    /** Conta do comprador; preenchida só nas compras da vitrine (D04). */
    buyerUserId: text("buyer_user_id"),
    buyerEmail: varchar("buyer_email", { length: 254 }).notNull(),
    status: text("status").$type<TicketStatus>().notNull().default("pending"),
    /** Valor pago: preço vigente no momento da compra (R03). */
    priceCents: integer("price_cents").notNull(),
    cardLast4: char("card_last4", { length: 4 }).notNull(),
    gatewayOutcome: text("gateway_outcome").$type<GatewayOutcome>().notNull(),
    gatewayDueAt: timestamp("gateway_due_at", { withTimezone: true }).notNull(),
    purchasedAt: timestamp("purchased_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    /** Momento do check-in ("Entrada liberada", F05); nulo = sem check-in. Gravado só pela F05; lido pela F04 como `checkedIn`. */
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({ name: "tickets_event_id_fkey", columns: [t.eventId], foreignColumns: [events.id] })
      .onDelete("restrict"),
    foreignKey({ name: "tickets_buyer_user_id_fkey", columns: [t.buyerUserId], foreignColumns: [users.id] })
      .onDelete("restrict"),
    uniqueIndex("tickets_code_key").on(t.code),
    index("tickets_event_idx").on(t.eventId, t.status),
    index("tickets_buyer_idx").on(t.buyerUserId, t.purchasedAt),
    index("tickets_pending_due_idx").on(t.gatewayDueAt).where(sql`${t.status} = 'pending'`),
    check("tickets_channel_check", sql`${t.channel} IN ('storefront','api')`),
    check(
      "tickets_status_check",
      sql`${t.status} IN ('pending','confirmed','declined','cancelled','refunded')`,
    ),
    check("tickets_buyer_check", sql`(${t.channel} = 'storefront') = (${t.buyerUserId} IS NOT NULL)`),
    check("tickets_price_check", sql`${t.priceCents} > 0`),
    check("tickets_outcome_check", sql`${t.gatewayOutcome} IN ('approve','decline')`),
  ],
);

export type Ticket = typeof tickets.$inferSelect;

export type User = typeof users.$inferSelect;
export type PublicUser = Pick<User, "id" | "name" | "email" | "role">;
