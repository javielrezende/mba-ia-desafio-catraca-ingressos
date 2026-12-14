import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

type Holder = { pool?: Pool; db?: Db };

// Uma instância por processo (o globalThis sobrevive ao hot reload do `next dev`).
const holder = globalThis as unknown as { __catracaDb?: Holder };
const state: Holder = (holder.__catracaDb ??= {});

export function getPool(): Pool {
  if (!state.pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL não está definida.");
    }
    state.pool = new Pool({ connectionString, max: 10 });
  }
  return state.pool;
}

export function getDb(): Db {
  state.db ??= drizzle(getPool(), { schema });
  return state.db;
}

export async function closeDb(): Promise<void> {
  const pool = state.pool;
  state.pool = undefined;
  state.db = undefined;
  if (pool) await pool.end();
}
