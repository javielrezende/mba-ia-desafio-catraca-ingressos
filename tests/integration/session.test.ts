import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { sessions } from "@/db/schema";
import { sha256Hex } from "@/lib/hash";
import { createSession, deleteSession, getSessionUser } from "@/server/auth/session";
import { createParticipant } from "@/server/auth/users";
import { truncateAll } from "./helpers";

describe("session", () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it("createSession + getSessionUser devolve o usuário", async () => {
    const user = await createParticipant({ name: "Carla", email: "carla@example.com", password: "12345678" });
    const { token, expiresAt } = await createSession(user.id);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 3600 * 1000);
    const found = await getSessionUser(token);
    expect(found).toEqual(user);

    const rows = await getDb().select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(sha256Hex(token));
    expect(rows[0]!.tokenHash).not.toBe(token);
    expect(rows[0]!.id).toMatch(/^ses_/);
  });

  it("getSessionUser ignora sessão expirada", async () => {
    const user = await createParticipant({ name: "Carla", email: "carla@example.com", password: "12345678" });
    const { token } = await createSession(user.id);
    await getDb()
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.tokenHash, sha256Hex(token)));
    expect(await getSessionUser(token)).toBeNull();
  });

  it("deleteSession invalida o token", async () => {
    const user = await createParticipant({ name: "Carla", email: "carla@example.com", password: "12345678" });
    const { token } = await createSession(user.id);
    await deleteSession(token);
    expect(await getSessionUser(token)).toBeNull();
  });

  it("token ausente ou adulterado não devolve usuário", async () => {
    expect(await getSessionUser(undefined)).toBeNull();
    expect(await getSessionUser("")).toBeNull();
    expect(await getSessionUser("adulterado")).toBeNull();
  });
});
