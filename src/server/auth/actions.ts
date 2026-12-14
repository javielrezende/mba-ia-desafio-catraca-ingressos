"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { MESSAGES, signInSchema, signUpSchema } from "@/lib/validation";
import { getDummyHash, verifyPassword } from "./password";
import {
  SESSION_COOKIE,
  createSession,
  deleteSession,
  sessionCookieOptions,
} from "./session";
import { EmailInUseError, createParticipant, findUserByEmail } from "./users";

export type SignUpState = {
  values: { name: string; email: string };
  errors: Partial<Record<"name" | "email" | "password", string>>;
  emailInUse?: boolean;
};

export type SignInState = {
  values: { email: string };
  error?: string;
};

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function startSession(userId: string): Promise<void> {
  const { token, expiresAt } = await createSession(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
}

export async function signUpAction(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const raw = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    password: field(formData, "password"),
  };
  const values = { name: raw.name, email: raw.email };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: SignUpState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "name" || key === "email" || key === "password") && !errors[key]) {
        errors[key] = issue.message;
      }
    }
    return { values, errors };
  }

  let userId: string;
  try {
    const user = await createParticipant(parsed.data);
    userId = user.id;
  } catch (error) {
    if (error instanceof EmailInUseError) {
      return { values, errors: { email: MESSAGES.emailInUse }, emailInUse: true };
    }
    throw error;
  }

  await startSession(userId);
  redirect(safeNext(field(formData, "next")) ?? "/");
}

export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.parse({
    email: field(formData, "email"),
    password: field(formData, "password"),
  });
  const next = safeNext(field(formData, "next"));
  const values = { email: field(formData, "email") };

  const user = parsed.email ? await findUserByEmail(parsed.email) : null;
  // Sempre roda um bcrypt, exista ou não a conta, para não revelar pelo tempo de resposta.
  const ok = await verifyPassword(parsed.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) {
    return { values, error: MESSAGES.invalidCredentials };
  }

  await startSession(user.id);
  redirect(next ?? (user.role === "organizer" ? "/organizador" : "/"));
}

export async function signOutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  store.delete(SESSION_COOKIE);
  redirect("/");
}
