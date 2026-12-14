import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  SEED,
  buyAndReadCode,
  checkIn,
  checkInResult,
  createEvent,
  createPublishedEvent,
  signInAndWait,
  unique,
  waitTicketStatus,
} from "./helpers";

const LABELS = ["Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita", "Estornados"];
const SEED_OCUPADO = "evt_seedaocupado";
const SEED_CANCELADO = "evt_seedacancelado";

type Numbers = Partial<Record<"confirmed" | "pending" | "checkins" | "available" | "revenue" | "refunded", string>>;

async function session(browser: Browser, account: { email: string; password: string }): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, account.email, account.password);
  return page;
}

function panel(page: Page) {
  return page.getByRole("region", { name: "Painel" });
}

async function expectPanel(page: Page, numbers: Numbers) {
  const region = panel(page);
  for (const [key, value] of Object.entries(numbers)) {
    await expect(region.getByTestId(`panel-${key}`)).toHaveText(value!);
  }
}

async function cancelOnManagePage(page: Page) {
  await page.getByRole("link", { name: "Cancelar evento" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("region", { name: "Resumo" })).toContainText("Cancelado");
}

test("painel: seis rótulos na ordem e números da seed", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  await org.goto(`/organizador/eventos/${SEED_OCUPADO}`);
  const region = panel(org);
  await expect(region.getByRole("heading", { level: 2, name: "Painel" })).toBeVisible();
  await expect(region.locator("dt")).toHaveText(LABELS);
  await expectPanel(org, {
    confirmed: "2",
    pending: "0",
    checkins: "0",
    available: "1",
    revenue: "R$ 40,00",
    refunded: "0",
  });

  await org.goto(`/organizador/eventos/${SEED_CANCELADO}`);
  await expectPanel(org, {
    confirmed: "0",
    pending: "0",
    checkins: "0",
    available: "0",
    revenue: "R$ 0,00",
    refunded: "0",
  });
  await org.context().close();
});

test("painel: rascunho mostra a lotação como vagas", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  await createEvent(org, { name: unique("Painel Rascunho"), capacity: "4", price: "10,00" });
  await expectPanel(org, { available: "4", revenue: "R$ 0,00", confirmed: "0", refunded: "0" });
  await org.context().close();
});

test("painel: recarga, check-in e cancelamento", async ({ browser }) => {
  const org = await session(browser, SEED.orgA);
  const name = unique("Painel Check-in Cancelado");
  const eventId = await createPublishedEvent(org, { name, capacity: "3", price: "30,00" });
  const managePath = `/organizador/eventos/${eventId}`;

  const paula = await session(browser, SEED.paula);
  const code = await buyAndReadCode(paula, eventId, name, "4000000000000001");
  await org.goto(managePath);
  // O gateway pode já ter respondido (2–5 s): o ingresso conta como pendente ou confirmado, nunca nos dois.
  const pending = Number(await panel(org).getByTestId("panel-pending").innerText());
  const confirmed = Number(await panel(org).getByTestId("panel-confirmed").innerText());
  expect(pending + confirmed).toBe(1);
  await expectPanel(org, { available: "2" });

  await waitTicketStatus(paula, name, "confirmado");
  await org.reload();
  await expectPanel(org, { pending: "0", confirmed: "1", revenue: "R$ 30,00", available: "2" });

  await buyAndReadCode(paula, eventId, name, "4000000000000001");
  await expect
    .poll(async () => {
      await org.reload();
      return panel(org).getByTestId("panel-confirmed").innerText();
    }, { timeout: 8000, intervals: [500] })
    .toBe("2");

  await checkIn(org, code);
  await expect(checkInResult(org)).toHaveText("Entrada liberada");
  await org.reload();
  await expectPanel(org, { confirmed: "2", checkins: "1", revenue: "R$ 60,00", available: "1" });

  await cancelOnManagePage(org);
  await org.reload();
  await expectPanel(org, {
    confirmed: "0",
    pending: "0",
    checkins: "0",
    available: "0",
    revenue: "R$ 0,00",
    refunded: "2",
  });
  await org.context().close();
  await paula.context().close();
});

test("painel: acesso só do dono", async ({ browser }) => {
  const path = `/organizador/eventos/${SEED_OCUPADO}`;

  const orgB = await session(browser, SEED.orgB);
  await orgB.goto(path);
  await expect(orgB.getByText("Evento não encontrado.")).toBeVisible();
  await expect(panel(orgB)).toHaveCount(0);
  for (const label of ["Confirmados", "Pendentes", "Estornados", "Receita"]) {
    await expect(orgB.getByText(label)).toHaveCount(0);
  }
  await orgB.context().close();

  const paula = await session(browser, SEED.paula);
  await paula.goto(path);
  await expect(panel(paula)).toHaveCount(0);
  await expect(paula.getByText("Meetup Lotado")).toHaveCount(0);
  await paula.context().close();

  const ctx = await browser.newContext();
  const visitor = await ctx.newPage();
  await visitor.goto(path);
  await expect(visitor).toHaveURL(/\/entrar/);
  await expect(panel(visitor)).toHaveCount(0);
  await ctx.close();
});
