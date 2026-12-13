import { describe, expect, it } from "vitest";
import { MESSAGES, normalizeEmail, signInSchema, signUpSchema } from "@/lib/validation";

function errorsOf(input: unknown) {
  const result = signUpSchema.safeParse(input);
  if (result.success) return {};
  const out: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0]);
    out[key] ??= issue.message;
  }
  return out;
}

describe("signUpSchema", () => {
  it("signUpSchema rejeita senha de 7 caracteres", () => {
    expect(errorsOf({ name: "Carla", email: "c@example.com", password: "1234567" }).password).toBe(
      MESSAGES.passwordTooShort,
    );
  });

  it("signUpSchema aceita senha de 8 e normaliza e-mail", () => {
    const parsed = signUpSchema.parse({
      name: "  Carla Teste ",
      email: "  Carla@Example.COM ",
      password: "12345678",
    });
    expect(parsed).toEqual({ name: "Carla Teste", email: "carla@example.com", password: "12345678" });
  });

  it("signUpSchema rejeita senha acima de 72", () => {
    expect(errorsOf({ name: "Carla", email: "c@example.com", password: "a".repeat(73) }).password).toBe(
      MESSAGES.passwordTooLong,
    );
    expect(signUpSchema.safeParse({ name: "C", email: "c@example.com", password: "a".repeat(72) }).success).toBe(
      true,
    );
  });

  it("rejeita nome vazio e e-mail mal formado", () => {
    const errors = errorsOf({ name: "   ", email: "não-é-email", password: "12345678" });
    expect(errors.name).toBe(MESSAGES.nameRequired);
    expect(errors.email).toBe(MESSAGES.emailInvalid);
  });

  it("rejeita nome com mais de 100 caracteres", () => {
    expect(errorsOf({ name: "a".repeat(101), email: "c@example.com", password: "12345678" }).name).toBe(
      MESSAGES.nameTooLong,
    );
  });
});

describe("signInSchema e normalizeEmail", () => {
  it("normaliza o e-mail da entrada", () => {
    expect(signInSchema.parse({ email: " PARTICIPANTE@catraca.local ", password: "x" }).email).toBe(
      "participante@catraca.local",
    );
    expect(normalizeEmail(" A@B.C ")).toBe("a@b.c");
  });
});
