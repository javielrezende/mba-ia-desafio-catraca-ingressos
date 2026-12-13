import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { closeDb, getDb, type Db } from "./client";
import { seed } from "./seed";

/** Trunca todas as tabelas da aplicação (schema `public`) e roda a seed de novo. */
export async function resetDatabase(db: Db = getDb()): Promise<void> {
  const result = await db.execute<{ tablename: string }>(
    sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  const tables = result.rows.map((row) => `"public"."${row.tablename.replace(/"/g, '""')}"`);
  if (tables.length > 0) {
    await db.execute(sql.raw(`TRUNCATE TABLE ${tables.join(", ")} RESTART IDENTITY CASCADE`));
  }
  await seed(db);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  resetDatabase()
    .then(async () => {
      console.log("banco resetado e seed concluída");
      await closeDb();
    })
    .catch(async (error: unknown) => {
      console.error("erro no reset:", error);
      await closeDb().catch(() => {});
      process.exit(1);
    });
}
