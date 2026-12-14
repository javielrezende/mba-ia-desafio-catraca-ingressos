import { expect, test, type Page } from "@playwright/test";
import { SEED, buyTicket, createPublishedEvent, showcaseCard, signInAndWait, signUpParticipant, ticketRow, unique } from "./helpers";

async function newEvent(page: Page, prefix: string, capacity = "2", price = "30,00") {
  await signInAndWait(page, SEED.orgA.email, SEED.orgA.password);
  const name = unique(prefix);
  const id = await createPublishedEvent(page, { name, capacity, price });
  return { id, name };
}

test("e2e: compra pendente e confirmada após recarga", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const { id, name } = await newEvent(await orgCtx.newPage(), "Pagamento");
  await orgCtx.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUpParticipant(page);
  await buyTicket(page, id, "4000000000000001");
  await expect(page).toHaveURL(/\/meus-ingressos\?compra=tkt_/);
  await expect(page.getByText("Compra registrada. Recarregue a página para ver o status do pagamento.")).toBeVisible();
  const row = ticketRow(page, name);
  await expect(row).toContainText("pendente");
  await expect(row).toContainText("R$ 30,00");
  const code = (await row.locator("code").innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{8}$/);

  await expect
    .poll(async () => {
      await page.reload();
      return ticketRow(page, name).innerText();
    }, { timeout: 6000, intervals: [500] })
    .toContain("confirmado");
  await expect(ticketRow(page, name)).toContainText(code);
  await page.goto("/");
  await expect(showcaseCard(page, name)).toContainText("1 vaga disponível");
  await ctx.close();
});

test("e2e: recusa libera a vaga e nova compra é aceita", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const { id, name } = await newEvent(await orgCtx.newPage(), "Recusa");
  await orgCtx.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUpParticipant(page);
  await buyTicket(page, id, "4000000000000002");
  await expect(page).toHaveURL(/\/meus-ingressos/);
  await expect
    .poll(async () => {
      await page.reload();
      return ticketRow(page, name).innerText();
    }, { timeout: 6000, intervals: [500] })
    .toContain("recusado");
  await page.goto("/");
  await expect(showcaseCard(page, name)).toContainText("2 vagas disponíveis");

  await buyTicket(page, id, "4000000000000001");
  await expect(page).toHaveURL(/\/meus-ingressos/);
  const rows = ticketRow(page, name);
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("pendente");
  await expect(rows.nth(1)).toContainText("recusado");
  const codes = await rows.locator("code").allInnerTexts();
  expect(new Set(codes).size).toBe(2);
  await ctx.close();
});

test("e2e: Meus ingressos não mostra ingressos de outro participante nem do canal de parceiros", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const { id, name } = await newEvent(await orgCtx.newPage(), "Do Novo");
  await orgCtx.close();

  const otherCtx = await browser.newContext();
  const other = await otherCtx.newPage();
  await signUpParticipant(other);
  await buyTicket(other, id, "4000000000000001");
  await expect(ticketRow(other, name)).toBeVisible();
  await otherCtx.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUpParticipant(page);
  await page.goto("/meus-ingressos");
  await expect(page.getByRole("heading", { level: 1, name: "Meus ingressos" })).toBeVisible();
  await expect(page.getByText("Você ainda não tem ingressos.")).toBeVisible();
  for (const text of [name, "Meetup Lotado", "Sessão Esgotada", "SEEDMTA2", "SEEDMTB3", "SEEDESG4"]) {
    await expect(page.locator("main")).not.toContainText(text);
  }
  await ctx.close();
});

test("e2e: compras simultâneas não passam da lotação", async ({ browser }) => {
  const orgCtx = await browser.newContext();
  const { id, name } = await newEvent(await orgCtx.newPage(), "Disputa");
  await orgCtx.close();

  const sessions = await Promise.all(
    Array.from({ length: 4 }, async () => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await signUpParticipant(page);
      await page.goto(`/eventos/${id}`);
      await page.getByLabel("Número do cartão").fill("4000000000000003");
      return { ctx, page };
    }),
  );
  await Promise.all(sessions.map(({ page }) => page.getByRole("button", { name: "Comprar ingresso" }).click()));
  const outcomes = await Promise.all(
    sessions.map(async ({ page }) => {
      await expect(
        page.getByText("Ingressos esgotados", { exact: true }).or(page.getByTestId("ticket-row")),
      ).toBeVisible();
      return page.url().includes("/meus-ingressos") ? "bought" : "sold_out";
    }),
  );
  expect(outcomes.filter((o) => o === "bought")).toHaveLength(2);
  expect(outcomes.filter((o) => o === "sold_out")).toHaveLength(2);

  const visitor = await browser.newContext();
  const vp = await visitor.newPage();
  await vp.goto("/");
  await expect(showcaseCard(vp, name)).toContainText("0 vagas disponíveis");
  await visitor.close();
  for (const { ctx } of sessions) await ctx.close();
});
