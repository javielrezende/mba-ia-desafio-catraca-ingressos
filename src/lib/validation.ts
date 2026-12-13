import { z } from "zod";

export const MESSAGES = {
  nameRequired: "Informe seu nome.",
  nameTooLong: "O nome pode ter no máximo 100 caracteres.",
  emailInvalid: "Informe um e-mail válido.",
  emailInUse: "Este e-mail já está em uso.",
  passwordTooShort: "A senha precisa ter pelo menos 8 caracteres.",
  passwordTooLong: "A senha pode ter no máximo 72 caracteres.",
  invalidCredentials: "E-mail ou senha inválidos.",
  organizerOnly: "Acesso restrito a organizadores.",
} as const;

/** Normaliza o e-mail: trim + minúsculas. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.email({ message: MESSAGES.emailInvalid }).max(254, { message: MESSAGES.emailInvalid }));

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: MESSAGES.nameRequired })
    .max(100, { message: MESSAGES.nameTooLong }),
  email: emailSchema,
  password: z
    .string()
    .min(8, { message: MESSAGES.passwordTooShort })
    .max(72, { message: MESSAGES.passwordTooLong }),
});

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().transform(normalizeEmail),
  password: z.string(),
});

export type SignInInput = z.infer<typeof signInSchema>;
