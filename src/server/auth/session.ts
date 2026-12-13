import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db/client";
import { sessions, users, type PublicUser } from "@/db/schema";
import { sha256Hex } from "@/lib/hash";
import { newId } from "@/lib/ids";

export const SESSION_COOKIE = "catraca_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type CreatedSession = { token: string; expiresAt: Date };

/** Cria uma sessão no banco; devolve o token opaco (o banco guarda só o SHA-256). */
export async function createSession(userId: string): Promise<CreatedSession> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await getDb().insert(sessions).values({
    id: newId("ses"),
    tokenHash: sha256Hex(token),
    userId,
    expiresAt,
  });
  return { token, expiresAt };
}

export async function deleteSession(token: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, sha256Hex(token)));
}

/** Devolve o usuário de um token de sessão válido e não expirado, ou `null`. */
export async function getSessionUser(token: string | undefined | null): Promise<PublicUser | null> {
  if (!token || token.length > 200) return null;
  const [row] = await getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256Hex(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: false,
    expires: expiresAt,
  };
}

/** Usuário da requisição atual (memoizado por requisição). */
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const store = await cookies();
  return getSessionUser(store.get(SESSION_COOKIE)?.value);
});

function signInUrl(nextPath: string): string {
  return `/entrar?next=${encodeURIComponent(nextPath)}`;
}

export async function requireUser(nextPath = "/"): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect(signInUrl(nextPath));
  return user;
}

export async function requireOrganizer(nextPath = "/organizador"): Promise<PublicUser> {
  const user = await requireUser(nextPath);
  if (user.role !== "organizer") redirect("/acesso-negado");
  return user;
}

export async function requireParticipant(nextPath = "/meus-ingressos"): Promise<PublicUser> {
  const user = await requireUser(nextPath);
  if (user.role !== "participant") redirect("/organizador");
  return user;
}
