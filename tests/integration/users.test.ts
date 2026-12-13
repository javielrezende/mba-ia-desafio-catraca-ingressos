import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { verifyPassword } from "@/server/auth/password";
import { EmailInUseError, createParticipant, findUserByEmail } from "@/server/auth/users";
import { truncateAll } from "./helpers";

describe("users", () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it("createParticipant cria papel participant com hash", async () => {
    const user = await createParticipant({ name: "Carla Teste", email: "carla@example.com", password: "12345678" });
    expect(user.role).toBe("participant");
    expect(user.id).toMatch(/^usr_[a-z2-7]{16}$/);
    const [row] = await getDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.passwordHash).not.toBe("12345678");
    expect(await verifyPassword("12345678", row!.passwordHash)).toBe(true);
  });

  it("createParticipant rejeita e-mail duplicado ignorando caixa", async () => {
    await createParticipant({ name: "Carla", email: "carla@example.com", password: "12345678" });
    await expect(
      createParticipant({ name: "Outra", email: "CARLA@Example.com", password: "12345678" }),
    ).rejects.toBeInstanceOf(EmailInUseError);
    const [{ count }] = (await getDb().execute<{ count: string }>(sql`SELECT count(*)::text AS count FROM users`))
      .rows as [{ count: string }];
    expect(count).toBe("1");
  });

  it("cadastros simultâneos com o mesmo e-mail criam uma única conta", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        createParticipant({ name: "Corrida", email: "corrida@example.com", password: "12345678" }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rows = await getDb().select().from(users).where(eq(users.email, "corrida@example.com"));
    expect(rows).toHaveLength(1);
  });

  it("findUserByEmail normaliza o e-mail", async () => {
    await createParticipant({ name: "Carla", email: "carla@example.com", password: "12345678" });
    expect((await findUserByEmail("  CARLA@example.com "))?.name).toBe("Carla");
    expect(await findUserByEmail("ninguem@example.com")).toBeNull();
  });
});
