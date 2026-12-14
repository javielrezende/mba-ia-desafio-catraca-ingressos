import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users, type PublicUser, type User } from "@/db/schema";
import { newId } from "@/lib/ids";
import { normalizeEmail } from "@/lib/validation";
import { hashPassword } from "./password";

export class EmailInUseError extends Error {
  constructor() {
    super("email_in_use");
    this.name = "EmailInUseError";
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (e.code === "23505" && (e.constraint === undefined || e.constraint === constraint)) {
      return true;
    }
    current = e.cause;
  }
  return false;
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/**
 * Cria uma conta de participante. A unicidade do e-mail é garantida pelo índice único
 * (sem leitura prévia), então duas tentativas simultâneas nunca criam duas contas.
 */
export async function createParticipant(input: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const passwordHash = await hashPassword(input.password);
  try {
    const [created] = await getDb()
      .insert(users)
      .values({
        id: newId("usr"),
        name: input.name.trim(),
        email: normalizeEmail(input.email),
        passwordHash,
        role: "participant",
      })
      .returning();
    return toPublicUser(created!);
  } catch (error) {
    if (isUniqueViolation(error, "users_email_key")) throw new EmailInUseError();
    throw error;
  }
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const [row] = await getDb()
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);
  return row ?? null;
}
