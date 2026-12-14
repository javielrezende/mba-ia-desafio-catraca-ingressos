import { expect, test } from "@playwright/test";
import {
  SEED,
  buyTicket,
  createPublishedEvent,
  showcaseCard,
  signInAndWait,
  signUpParticipant,
  unique,
} from "./helpers";

const SHOW_DA_ANA = "evt_seedapublicado";

test("e2e: vitrine sem login, ordem e vagas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Eventos à venda" })).toBeVisible();
  const text = await page.locator("main").innerText();
  const order = ["Meetup Lotado", "Sessão Esgotada", "Show da Ana", "Workshop do Bruno"].map((n) => text.indexOf(n));
  for (const i of order) expect(i).toBeGreaterThanOrEqual(0);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await expect(page.locator("main")).not.toContainText("Ensaio da Ana");
  await expect(page.locator("main")).not.toContainText("Festa Suspensa");

  const show = showcaseCard(page, "Show da Ana");
  await expect(show).toContainText(/\d{2}\/\d{2}\/\d{4} 21:00/);
  await expect(show).toContainText("Bar do Centro");
  await expect(show).toContainText("R$ 100,00");
  await expect(show).toContainText("2 vagas disponíveis");
  await expect(show.getByRole("link", { name: "Comprar ingresso" })).toBeVisible();
  await expect(showcaseCard(page, "Meetup Lotado")).toContainText("1 vaga disponível");
});

test("e2e: esgotado no lugar do botão na vitrine e na página do evento", async ({ page }) => {
  await page.goto("/");
  const card = showcaseCard(page, "Sessão Esgotada");
  await expect(card).toContainText("0 vagas disponíveis");
  await expect(card.getByText("Ingressos esgotados", { exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "Comprar ingresso" })).toHaveCount(0);

  await signInAndWait(page, SEED.paula.email, SEED.paula.password);
  await page.goto("/eventos/evt_seedaesgotado");
  await expect(page.getByText("0 vagas disponíveis")).toBeVisible();
  await expect(page.getByText("Ingressos esgotados", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Comprar ingresso" })).toHaveCount(0);
  await expect(page.getByLabel("Número do cartão")).toHaveCount(0);
});

test("e2e: páginas de rascunho, cancelado e inexistente respondem 404", async ({ page }) => {
  for (const id of ["evt_seedarascunho", "evt_seedacancelado", "evt_inexistente0000"]) {
    const response = await page.goto(`/eventos/${id}`);
    expect(response?.status(), id).toBe(404);
    await expect(page.getByText("Evento não encontrado.")).toBeVisible();
  }
});

test("e2e: visitante vai para entrar e volta ao evento", async ({ page }) => {
  await page.goto(`/eventos/${SHOW_DA_ANA}`);
  await page.getByRole("main").getByRole("link", { name: "Comprar ingresso" }).click();
  await expect(page).toHaveURL(`/entrar?next=%2Feventos%2F${SHOW_DA_ANA}`);
  await expect(page.getByRole("main").getByRole("link", { name: "Criar conta" })).toHaveAttribute(
    "href",
    `/criar-conta?next=%2Feventos%2F${SHOW_DA_ANA}`,
  );
  await page.getByLabel("E-mail").fill(SEED.paula.email);
  await page.getByLabel("Senha").fill(SEED.paula.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(`/eventos/${SHOW_DA_ANA}`);
  await expect(page.getByLabel("Número do cartão")).toBeVisible();
});

test("e2e: cadastro a partir da compra volta ao evento", async ({ page }) => {
  await signUpParticipant(page, `/eventos/${SHOW_DA_ANA}`);
  await expect(page).toHaveURL(`/eventos/${SHOW_DA_ANA}`);
  await expect(page.getByLabel("Número do cartão")).toBeVisible();
});

test("e2e: organizador não recebe o formulário de compra", async ({ page }) => {
  await signInAndWait(page, SEED.orgA.email, SEED.orgA.password);
  await page.goto("/eventos/evt_seedbpublicado");
  await expect(page.getByRole("heading", { level: 1, name: "Workshop do Bruno" })).toBeVisible();
  await expect(page.getByText("Compras são feitas por contas de participante.")).toBeVisible();
  await expect(page.getByLabel("Número do cartão")).toHaveCount(0);
});

test("e2e: cartão inválido não cria ingresso", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const org = await orgCtx.newPage();
  await signInAndWait(org, SEED.orgA.email, SEED.orgA.password);
  const name = unique("Cartão Inválido");
  const id = await createPublishedEvent(org, { name, capacity: "2", price: "30,00" });
  await orgCtx.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUpParticipant(page);
  for (const card of ["123", "400000000000001"]) {
    await buyTicket(page, id, card);
    await expect(page.getByText("Informe um número de cartão com 16 dígitos.")).toBeVisible();
    await expect(page).toHaveURL(`/eventos/${id}`);
    await expect(page.getByLabel("Número do cartão")).toHaveValue(card);
    await expect(page.getByText("2 vagas disponíveis")).toBeVisible();
  }
  await page.goto("/meus-ingressos");
  await expect(page.getByText("Você ainda não tem ingressos.")).toBeVisible();
  await ctx.close();
});

test("e2e: esgotado com a página aberta", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const org = await orgCtx.newPage();
  await signInAndWait(org, SEED.orgA.email, SEED.orgA.password);
  const name = unique("Última Vaga");
  const id = await createPublishedEvent(org, { name, capacity: "1", price: "30,00" });
  await orgCtx.close();

  const aCtx = await browser.newContext();
  const a = await aCtx.newPage();
  await signUpParticipant(a);
  await a.goto(`/eventos/${id}`);
  await expect(a.getByText("1 vaga disponível")).toBeVisible();

  const bCtx = await browser.newContext();
  const b = await bCtx.newPage();
  await signUpParticipant(b);
  await buyTicket(b, id, "4000000000000003");
  await expect(b).toHaveURL(/\/meus-ingressos/);

  await a.getByLabel("Número do cartão").fill("4000000000000001");
  await a.getByRole("button", { name: "Comprar ingresso" }).click();
  await expect(a.getByText("Ingressos esgotados", { exact: true })).toBeVisible();
  await expect(a).toHaveURL(`/eventos/${id}`);
  await a.reload();
  await expect(a.getByText("0 vagas disponíveis")).toBeVisible();
  await a.goto("/meus-ingressos");
  await expect(a.locator("main")).not.toContainText(name);
  await aCtx.close();
  await bCtx.close();
});
