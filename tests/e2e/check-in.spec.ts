import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  SEED,
  buyAndReadCode,
  checkIn,
  checkInResult,
  createPublishedEvent,
  signInAndWait,
  unique,
  waitTicketStatus,
} from "./helpers";

const R10 = [
  "Ingresso inválido para este evento",
  "Evento cancelado",
  "Ingresso não confirmado",
  "Ingresso já utilizado",
  "Entrada liberada",
];

async function session(browser: Browser, account: { email: string; password: string }): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, account.email, account.password);
  return page;
}

async function cancelOnManagePage(page: Page) {
  await page.getByRole("link", { name: "Cancelar evento" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("region", { name: "Resumo" })).toContainText("Cancelado");
}

test("e2e: entrada liberada e já utilizado", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  const name = unique("Portaria");
  const eventId = await createPublishedEvent(org, { name, capacity: "3", price: "20,00" });

  const paula = await session(browser, SEED.paula);
  const code = await buyAndReadCode(paula, eventId, name, "4000000000000001");
  await waitTicketStatus(paula, name, "confirmado");

  const field = org.getByLabel("Código do ingresso");
  await expect(field).toHaveValue("");
  for (const message of R10) await expect(org.getByText(message, { exact: true })).toHaveCount(0);

  await checkIn(org, code.toLowerCase());
  await expect(checkInResult(org)).toHaveText("Entrada liberada");
  await expect(org).toHaveURL(new RegExp(`/organizador/eventos/${eventId}$`));
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();

  await checkIn(org, code);
  await expect(checkInResult(org)).toHaveText("Ingresso já utilizado");
  await expect(field).toHaveValue("");

  await waitTicketStatus(paula, name, "confirmado");
  await org.context().close();
  await paula.context().close();
});

test("e2e: não confirmado, inválido e código vazio", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  const name = unique("Pendente");
  const eventId = await createPublishedEvent(org, { name, capacity: "3", price: "20,00" });

  const paula = await session(browser, SEED.paula);
  const declined = await buyAndReadCode(paula, eventId, name, "4000000000000002");
  await waitTicketStatus(paula, name, "recusado");
  const pending = await buyAndReadCode(paula, eventId, name, "4000000000000003");

  await checkIn(org, pending);
  await expect(checkInResult(org)).toHaveText("Ingresso não confirmado");
  await checkIn(org, declined);
  await expect(checkInResult(org)).toHaveText("Ingresso não confirmado");

  await checkIn(org, "ZZZZZZZZ");
  await expect(checkInResult(org)).toHaveText("Ingresso inválido para este evento");
  await checkIn(org, "SEEDESG4");
  await expect(checkInResult(org)).toHaveText("Ingresso inválido para este evento");

  await org.reload();
  await checkIn(org, "   ");
  await expect(org.getByText("Informe o código do ingresso.")).toBeVisible();
  for (const message of R10) await expect(org.getByText(message, { exact: true })).toHaveCount(0);
  await expect(org.getByLabel("Código do ingresso")).toBeFocused();
  await expect(org).toHaveURL(new RegExp(`/organizador/eventos/${eventId}$`));

  await org.context().close();
  await paula.context().close();
});

test("e2e: evento cancelado na gestão", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  const name = unique("Cancelado na Porta");
  const eventId = await createPublishedEvent(org, { name, capacity: "3", price: "20,00" });

  const paula = await session(browser, SEED.paula);
  const code = await buyAndReadCode(paula, eventId, name, "4000000000000001");
  await waitTicketStatus(paula, name, "confirmado");

  await checkIn(org, code);
  await expect(checkInResult(org)).toHaveText("Entrada liberada");

  await cancelOnManagePage(org);
  await expect(org.getByLabel("Código do ingresso")).toBeVisible();
  await checkIn(org, code);
  await expect(checkInResult(org)).toHaveText("Evento cancelado");
  await checkIn(org, "SEEDESG4");
  await expect(checkInResult(org)).toHaveText("Ingresso inválido para este evento");
  await checkIn(org, "ZZZZZZZZ");
  await expect(checkInResult(org)).toHaveText("Ingresso inválido para este evento");

  await org.context().close();
  await paula.context().close();
});

test("e2e: organizador B não vê o formulário", async ({ browser }) => {
  const orgB = await session(browser, SEED.orgB);
  const response = await orgB.goto("/organizador/eventos/evt_seedaocupado");
  expect(response?.status()).toBe(404);
  await expect(orgB.getByText("Evento não encontrado.")).toBeVisible();
  await expect(orgB.getByLabel("Código do ingresso")).toHaveCount(0);
  await expect(orgB.getByRole("button", { name: "Fazer check-in" })).toHaveCount(0);
  await expect(orgB.getByText("Meetup Lotado")).toHaveCount(0);
  await orgB.context().close();
});

test("e2e: dois check-ins simultâneos liberam uma entrada só", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  const name = unique("Simultâneo");
  const eventId = await createPublishedEvent(org, { name, capacity: "3", price: "20,00" });
  const paula = await session(browser, SEED.paula);
  const code = await buyAndReadCode(paula, eventId, name, "4000000000000001");
  await waitTicketStatus(paula, name, "confirmado");

  const org2 = await session(browser, SEED.orgA);
  await org2.goto(`/organizador/eventos/${eventId}`);
  for (const p of [org, org2]) await p.getByLabel("Código do ingresso").fill(code);
  await Promise.all([org, org2].map((p) => p.getByRole("button", { name: "Fazer check-in" }).click()));
  await expect(checkInResult(org)).not.toHaveText("");
  await expect(checkInResult(org2)).not.toHaveText("");
  const texts = [await checkInResult(org).innerText(), await checkInResult(org2).innerText()].sort();
  expect(texts).toEqual(["Entrada liberada", "Ingresso já utilizado"]);

  for (const p of [org, org2, paula]) await p.context().close();
});
