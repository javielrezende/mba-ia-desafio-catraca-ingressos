import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { Pool } from "pg";

let container: StartedPostgreSqlContainer | undefined;

/**
 * Sobe um Postgres 16 descartável em porta aleatória, aplica as migrations e exporta
 * `DATABASE_URL` para os workers do Vitest. Derruba o container no fim.
 */
export async function setup(): Promise<void> {
  container = await new PostgreSqlContainer("postgres:16-alpine")
    .withDatabase("catraca_test")
    .withUsername("catraca")
    .withPassword("catraca")
    .start();

  const url = container.getConnectionUri();
  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle(pool), {
      migrationsFolder: path.resolve(import.meta.dirname, "../../src/db/migrations"),
    });
  } finally {
    await pool.end();
  }
  process.env.DATABASE_URL = url;
}

export async function teardown(): Promise<void> {
  await container?.stop();
}
