import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, getDb, type Db } from "./client";

export const MIGRATIONS_FOLDER = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "migrations",
);

export async function runMigrations(db: Db = getDb()): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runMigrations()
    .then(async () => {
      console.log("migrations aplicadas");
      await closeDb();
    })
    .catch(async (error: unknown) => {
      console.error("erro ao aplicar migrations:", error);
      await closeDb().catch(() => {});
      process.exit(1);
    });
}
