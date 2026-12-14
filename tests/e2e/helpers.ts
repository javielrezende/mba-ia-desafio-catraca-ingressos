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

/** Valor de `datetime-local` daqui a `days` dias às `hour`:00 (relógio local do navegador de teste). */
export function futureLocalDateTime(days: number, hour = 20): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}

/** `"2027-01-15T20:00"` → `"15/01/2027 20:00"`. */
export function displayDateTime(local: string): string {
  const [date, time] = local.split("T");
  const [y, m, d] = date!.split("-");
  return `${d}/${m}/${y} ${time}`;
}

export type EventData = {
  name: string;
  startsAt?: string;
  venue?: string;
  capacity?: string;
  price?: string;
};

/** Cria um evento pela interface (organizador já logado) e espera a página de gestão. */
export async function createEvent(page: Page, data: EventData) {
  await page.goto("/organizador/eventos/novo");
  await page.getByLabel("Nome").fill(data.name);
  await page.getByLabel("Data e hora de início").fill(data.startsAt ?? futureLocalDateTime(30));
  await page.getByLabel("Local").fill(data.venue ?? "Bar Teste");
  await page.getByLabel("Lotação").fill(data.capacity ?? "2");
  await page.getByLabel("Preço (R$)").fill(data.price ?? "100,00");
  await page.getByRole("button", { name: "Criar evento" }).click();
  await expect(page).toHaveURL(/\/organizador\/eventos\/evt_[a-z2-7]+$/);
  await expect(page.getByRole("heading", { level: 1, name: data.name })).toBeVisible();
}

export function unique(name: string) {
  return `${name} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
}

/** Cria e publica um evento pela interface (organizador já logado); devolve o id do evento. */
export async function createPublishedEvent(page: Page, data: EventData): Promise<string> {
  await createEvent(page, data);
  const id = page.url().split("/").pop()!;
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByRole("region", { name: "Resumo" })).toContainText("Publicado");
  return id;
}

/** Compra pela página do evento (participante já logado). Não espera o resultado. */
export async function buyTicket(page: Page, eventId: string, card: string) {
  await page.goto(`/eventos/${eventId}`);
  await page.getByLabel("Número do cartão").fill(card);
  await page.getByRole("button", { name: "Comprar ingresso" }).click();
}

/** Cria uma conta de participante pela interface; devolve o e-mail usado. */
export async function signUpParticipant(page: Page, next?: string): Promise<string> {
  const email = uniqueEmail("participante");
  await page.goto(next ? `/criar-conta?next=${encodeURIComponent(next)}` : "/criar-conta");
  await page.getByLabel("Nome").fill("Participante Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-segura");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(header(page).getByRole("link", { name: "Meus ingressos" })).toBeVisible();
  return email;
}

/** Card de um evento na vitrine. */
export function showcaseCard(page: Page, name: string) {
  return page.getByTestId("event-card").filter({ hasText: name });
}

/** Linha de "Meus ingressos" de um evento. */
export function ticketRow(page: Page, name: string) {
  return page.getByTestId("ticket-row").filter({ hasText: name });
}

/** Entra e espera a sessão estar ativa (o cabeçalho mostra "Sair"). */
export async function signInAndWait(page: Page, email: string, password: string) {
  await signIn(page, email, password);
  await expect(header(page).getByRole("button", { name: "Sair" })).toBeVisible();
}

/** Região de resultado do check-in na página de gestão (texto = só a mensagem de R10). */
export function checkInResult(page: Page) {
  return page.getByRole("region", { name: "Check-in" }).getByRole("status");
}

/** Faz o check-in de um código na página de gestão (organizador dono já nela). */
export async function checkIn(page: Page, code: string) {
  const section = page.getByRole("region", { name: "Check-in" });
  await section.getByLabel("Código do ingresso").fill(code);
  await section.getByRole("button", { name: "Fazer check-in" }).click();
}

/** Compra pela vitrine e devolve o código exibido em "Meus ingressos" (participante já logado). */
export async function buyAndReadCode(page: Page, eventId: string, eventName: string, card: string): Promise<string> {
  await buyTicket(page, eventId, card);
  await expect(page).toHaveURL(/\/meus-ingressos\?compra=tkt_/);
  const row = page.getByTestId("ticket-row").filter({ hasText: eventName }).first();
  await expect(row).toBeVisible();
  return (await row.locator("code").innerText()).trim();
}

/** Recarrega "Meus ingressos" até a linha do evento conter o texto. */
export async function waitTicketStatus(page: Page, eventName: string, text: string, timeout = 8000) {
  await expect
    .poll(async () => {
      await page.reload();
      return page.getByTestId("ticket-row").filter({ hasText: eventName }).first().innerText();
    }, { timeout, intervals: [500] })
    .toContain(text);
}

/** Requisição à API de parceiros com a chave da seed; devolve status e corpo (texto e JSON). */
export async function partnerRequest(
  request: import("@playwright/test").APIRequestContext,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<{ status: number; text: string; json: unknown }> {
  const response = await request.fetch(`/api/partner${path}`, {
    method,
    headers: { "X-Api-Key": SEED.partnerKey, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    data: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status(), text, json };
}
