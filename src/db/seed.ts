import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { sha256Hex } from "../lib/hash";
import { newId } from "../lib/ids";
import { hashPassword } from "../server/auth/password";
import { closeDb, getDb, type Db } from "./client";
import { partnerKeys, users, type Role } from "./schema";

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

/** Seed idempotente: upsert das contas por e-mail e da chave de parceiro pelo hash. */
export async function seed(db: Db = getDb()): Promise<void> {
  for (const account of SEED_ACCOUNTS) {
    const passwordHash = await hashPassword(account.password);
    await db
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
      });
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
