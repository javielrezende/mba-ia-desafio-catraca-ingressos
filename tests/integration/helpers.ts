import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

/** Limpa as tabelas da aplicação entre testes de integração. */
export async function truncateAll(): Promise<void> {
  await getDb().execute(sql`TRUNCATE TABLE tickets, events, sessions, partner_keys, users RESTART IDENTITY CASCADE`);
}
