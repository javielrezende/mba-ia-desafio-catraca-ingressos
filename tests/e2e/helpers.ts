import { expect, type Page } from "@playwright/test";

export const SEED = {
  orgA: { name: "Ana Organizadora", email: "organizador.a@catraca.local", password: "catraca-org-a" },
  orgB: { name: "Bruno Organizador", email: "organizador.b@catraca.local", password: "catraca-org-b" },
  paula: { name: "Paula Participante", email: "participante@catraca.local", password: "catraca-participante" },
  partnerKey: "catraca-partner-key-dev",
} as const;

export function header(page: Page) {
  return page.getByRole("banner");
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function signOut(page: Page) {
  await header(page).getByRole("button", { name: "Sair" }).click();
  await expect(header(page).getByRole("link", { name: "Entrar" })).toBeVisible();
}

export function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}
