import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  SEED,
  buyTicket,
  createEvent,
  createPublishedEvent,
  showcaseCard,
  signInAndWait,
  signUpParticipant,
  ticketRow,
  unique,
  uniqueEmail,
} from "./helpers";

async function orgSession(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, SEED.orgA.email, SEED.orgA.password);
  return { ctx, page };
}

async function reloadUntil(page: Page, name: string, text: string, timeout: number) {
  await expect
    .poll(async () => {
      await page.reload();
      return ticketRow(page, name).innerText();
    }, { timeout, intervals: [500] })
    .toContain(text);
}

test("e2e: rascunho fora da vitrine, publicação, cadastro e compra confirmada", async ({ browser }) => {
  const org = await orgSession(browser);
  const name = unique("Estreia");
  await createEvent(org.page, { name, venue: "Palco Novo", capacity: "2", price: "100,00" });
  const id = org.page.url().split("/").pop()!;

  const visitorCtx = await browser.newContext();
  const v = await visitorCtx.newPage();
  await v.goto("/");
  await expect(v.locator("main")).not.toContainText(name);

  await org.page.getByRole("button", { name: "Publicar" }).click();
  await expect(org.page.getByRole("region", { name: "Resumo" })).toContainText("Publicado");

  await v.reload();
  await expect(showcaseCard(v, name)).toContainText("2 vagas disponíveis");
  await showcaseCard(v, name).getByRole("link", { name }).click();
  await expect(v).toHaveURL(`/eventos/${id}`);
  await v.getByRole("main").getByRole("link", { name: "Comprar ingresso" }).click();
  await v.getByRole("main").getByRole("link", { name: "Criar conta" }).click();
  await v.getByLabel("Nome").fill("Visitante Novo");
  await v.getByLabel("E-mail").fill(uniqueEmail("visitante"));
  await v.getByLabel("Senha").fill("12345678");
  await v.getByRole("button", { name: "Criar conta" }).click();
  await expect(v).toHaveURL(`/eventos/${id}`);
  await v.getByLabel("Número do cartão").fill("4000000000000001");
  const started = Date.now();
  await v.getByRole("button", { name: "Comprar ingresso" }).click();
  await expect(v).toHaveURL(/\/meus-ingressos/);
  expect(Date.now() - started).toBeLessThan(2000);
  await expect(ticketRow(v, name)).toContainText("pendente");
  await expect(ticketRow(v, name).locator("code")).toHaveText(/^[A-Z0-9]{8}$/);
  await reloadUntil(v, name, "confirmado", 5000 - (Date.now() - started));
  await visitorCtx.close();
  await org.ctx.close();
});

test("e2e: vagas ocupadas pela vitrine limitam a edição de lotação", async ({ browser }) => {
  const org = await orgSession(browser);
  const name = unique("Lotação Dupla");
  const id = await createPublishedEvent(org.page, { name, capacity: "2", price: "20,00" });

  const pCtx = await browser.newContext();
  const p = await pCtx.newPage();
  await signUpParticipant(p);
  for (let i = 0; i < 2; i++) {
    await buyTicket(p, id, "4000000000000001");
    await expect(p).toHaveURL(/\/meus-ingressos/);
  }

  await org.page.goto(`/organizador/eventos/${id}`);
  await org.page.getByLabel("Lotação").fill("1");
  await org.page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(org.page.getByText("A lotação não pode ficar menor que as vagas já ocupadas.")).toBeVisible();
  await org.page.getByLabel("Lotação").fill("3");
  await org.page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(org.page.getByText("Alterações salvas.")).toBeVisible();
  await org.page.reload();
  await expect(org.page.getByTestId("event-capacity")).toHaveText("3");

  await p.context().clearCookies();
  await p.goto("/");
  await expect(showcaseCard(p, name)).toContainText("1 vaga disponível");
  await pCtx.close();
  await org.ctx.close();
});

test("e2e: evento cancelado na gestão sai da vitrine e não aceita compra", async ({ browser }) => {
  const org = await orgSession(browser);
  const name = unique("Cancelável");
  const id = await createPublishedEvent(org.page, { name, capacity: "2", price: "20,00" });

  const pCtx = await browser.newContext();
  const p = await pCtx.newPage();
  await signUpParticipant(p);
  await p.goto(`/eventos/${id}`);
  await expect(p.getByLabel("Número do cartão")).toBeVisible();

  await org.page.getByRole("link", { name: "Cancelar evento" }).click();
  await org.page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(org.page.getByText("Este evento foi cancelado.")).toBeVisible();

  const vCtx = await browser.newContext();
  const v = await vCtx.newPage();
  await v.goto("/");
  await expect(v.locator("main")).not.toContainText(name);

  await p.getByLabel("Número do cartão").fill("4000000000000001");
  await p.getByRole("button", { name: "Comprar ingresso" }).click();
  await expect(p.getByText("Este evento não está mais à venda.")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Evento não encontrado.")).toBeVisible();
  await p.goto("/meus-ingressos");
  await expect(p.locator("main")).not.toContainText(name);
  await vCtx.close();
  await pCtx.close();
  await org.ctx.close();
});

test("e2e: códigos distintos e preço alterado não muda o valor pago", async ({ browser }) => {
  const org = await orgSession(browser);
  const a = unique("Preço Fixo");
  const b = unique("Códigos");
  const idA = await createPublishedEvent(org.page, { name: a, capacity: "2", price: "30,00" });
  const idB = await createPublishedEvent(org.page, { name: b, capacity: "5", price: "50,00" });

  const pCtx = await browser.newContext();
  const p = await pCtx.newPage();
  await signUpParticipant(p);
  for (const [id, card] of [[idA, "4000000000000001"], [idB, "4000000000000002"], [idB, "4000000000000003"]] as const) {
    await buyTicket(p, id, card);
    await expect(p).toHaveURL(/\/meus-ingressos/);
  }
  const codes = (await p.getByTestId("ticket-row").locator("code").allInnerTexts()).map((c) => c.trim());
  expect(codes).toHaveLength(3);
  expect(new Set(codes).size).toBe(3);
  for (const code of codes) {
    expect(code).toMatch(/^[A-Z0-9]{8}$/);
    expect(["SEEDMTA2", "SEEDMTB3", "SEEDESG4"]).not.toContain(code);
  }

  await org.page.goto(`/organizador/eventos/${idA}`);
  await org.page.getByLabel("Preço (R$)").fill("45,00");
  await org.page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(org.page.getByText("Alterações salvas.")).toBeVisible();
  await p.reload();
  await expect(ticketRow(p, a)).toContainText("R$ 30,00");
  await expect(ticketRow(p, a)).not.toContainText("R$ 45,00");
  await p.goto("/");
  await expect(showcaseCard(p, a)).toContainText("R$ 45,00");
  await pCtx.close();
  await org.ctx.close();
});

test("e2e: envios forçados sem sessão, de organizador e com eventId trocado não criam ingresso", async ({ browser }) => {
  const org = await orgSession(browser);
  const name = unique("Forçado");
  const id = await createPublishedEvent(org.page, { name, capacity: "2", price: "20,00" });
  const orgCookies = await org.ctx.cookies();

  const pCtx = await browser.newContext();
  const p = await pCtx.newPage();
  await signUpParticipant(p);

  // eventId trocado para um rascunho e para um cancelado
  for (const target of ["evt_seedarascunho", "evt_seedacancelado"]) {
    await p.goto(`/eventos/${id}`);
    await p.locator('input[name="eventId"]').evaluate((el, v) => ((el as HTMLInputElement).value = v), target);
    await p.getByLabel("Número do cartão").fill("4000000000000001");
    await p.getByRole("button", { name: "Comprar ingresso" }).click();
    await expect(p.getByText("Este evento não está mais à venda.")).toBeVisible();
  }

  // cookie de organizador
  await p.goto(`/eventos/${id}`);
  const participantCookies = await pCtx.cookies();
  await pCtx.clearCookies();
  await pCtx.addCookies(orgCookies);
  await p.getByLabel("Número do cartão").fill("4000000000000001");
  await p.getByRole("button", { name: "Comprar ingresso" }).click();
  await expect(p.getByText("Compras são feitas por contas de participante.")).toBeVisible();

  // sem cookie
  await pCtx.clearCookies();
  await pCtx.addCookies(participantCookies);
  await p.goto(`/eventos/${id}`);
  await pCtx.clearCookies();
  await p.getByLabel("Número do cartão").fill("4000000000000001");
  await p.getByRole("button", { name: "Comprar ingresso" }).click();
  await expect(p).toHaveURL(`/entrar?next=%2Feventos%2F${id}`);

  await p.goto(`/eventos/${id}`);
  await expect(p.getByText("2 vagas disponíveis")).toBeVisible();
  await pCtx.addCookies(participantCookies);
  await p.goto("/meus-ingressos");
  await expect(p.getByText("Você ainda não tem ingressos.")).toBeVisible();
  await pCtx.close();
  await org.ctx.close();
});

test("e2e: cartão 0004 em lotação 1 esgota enquanto pendente e libera a vaga na recusa", async ({ browser }) => {
  test.setTimeout(90_000);
  const org = await orgSession(browser);
  const name = unique("Pagamento Lento");
  const id = await createPublishedEvent(org.page, { name, capacity: "1", price: "30,00" });
  await org.ctx.close();

  const pCtx = await browser.newContext();
  const p = await pCtx.newPage();
  await signUpParticipant(p);
  await buyTicket(p, id, "4000000000000004");
  const started = Date.now();
  await expect(p).toHaveURL(/\/meus-ingressos/);
  await p.goto("/");
  await expect(showcaseCard(p, name)).toContainText("0 vagas disponíveis");
  await expect(showcaseCard(p, name)).toContainText("Ingressos esgotados");

  await p.waitForTimeout(Math.max(0, 25_000 - (Date.now() - started)));
  await p.goto("/meus-ingressos");
  await expect(ticketRow(p, name)).toContainText("pendente");
  await p.waitForTimeout(Math.max(0, 41_000 - (Date.now() - started)));
  await p.reload();
  await expect(ticketRow(p, name)).toContainText("recusado");
  await p.goto("/");
  await expect(showcaseCard(p, name)).toContainText("1 vaga disponível");
  await expect(showcaseCard(p, name).getByRole("link", { name: "Comprar ingresso" })).toBeVisible();
  await pCtx.close();
});
