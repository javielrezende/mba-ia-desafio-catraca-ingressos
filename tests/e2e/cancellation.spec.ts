import { expect, test, type Browser, type Page } from "@playwright/test";
import { SEED, buyTicket, createPublishedEvent, signInAndWait, unique } from "./helpers";

// Gateway no modo padrão: confirmação/recusa rápidas em 2–5 s, lentas em 30–40 s.

async function session(browser: Browser, email: string, password: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, email, password);
  return { ctx, page };
}

/** Linha de "Meus ingressos" pelo código do ingresso. */
function rowByCode(page: Page, code: string) {
  return page.getByTestId("ticket-row").filter({ hasText: code });
}

/** Compra pela vitrine e devolve o código da linha nova (a mais recente do evento). */
async function buyAndCode(page: Page, eventId: string, name: string, card: string): Promise<string> {
  await buyTicket(page, eventId, card);
  await expect(page).toHaveURL(/\/meus-ingressos/);
  const row = page.getByTestId("ticket-row").filter({ hasText: name }).first();
  await expect(row).toContainText("pendente");
  return (await row.locator("code").innerText()).trim();
}

async function waitStatus(page: Page, code: string, label: string, timeout: number) {
  await expect
    .poll(
      async () => {
        await page.reload();
        return rowByCode(page, code).innerText();
      },
      { timeout, intervals: [500] },
    )
    .toContain(label);
}

async function cancelFromManagement(page: Page, eventId: string) {
  await page.goto(`/organizador/eventos/${eventId}`);
  await page.getByRole("link", { name: "Cancelar evento" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("region", { name: "Resumo" })).toContainText("Cancelado");
}

test("e2e: confirmado vira estornado", async ({ browser }) => {
  const org = await session(browser, SEED.orgA.email, SEED.orgA.password);
  const paula = await session(browser, SEED.paula.email, SEED.paula.password);
  const name = unique("Estorno");
  const id = await createPublishedEvent(org.page, { name, capacity: "5", price: "50,00" });

  const code = await buyAndCode(paula.page, id, name, "4000000000000001");
  await waitStatus(paula.page, code, "confirmado", 8000);

  await cancelFromManagement(org.page, id);
  await waitStatus(paula.page, code, "estornado", 10_000);
  const row = rowByCode(paula.page, code);
  await expect(row).toContainText("R$ 50,00");
  await expect(row).not.toContainText("confirmado");
  await org.ctx.close();
  await paula.ctx.close();
});

test("e2e: recusado continua recusado", async ({ browser }) => {
  const org = await session(browser, SEED.orgA.email, SEED.orgA.password);
  const paula = await session(browser, SEED.paula.email, SEED.paula.password);
  const name = unique("Recusado");
  const id = await createPublishedEvent(org.page, { name, capacity: "5", price: "50,00" });

  const code = await buyAndCode(paula.page, id, name, "4000000000000002");
  await waitStatus(paula.page, code, "recusado", 8000);

  await cancelFromManagement(org.page, id);
  await paula.page.reload();
  const row = rowByCode(paula.page, code);
  await expect(row).toContainText("recusado");
  await expect(row).not.toContainText("cancelado");
  await expect(row).not.toContainText("estornado");
  await org.ctx.close();
  await paula.ctx.close();
});

test("e2e: pendente vira cancelado e continua após a resposta lenta", async ({ browser }) => {
  test.slow();
  const org = await session(browser, SEED.orgA.email, SEED.orgA.password);
  const paula = await session(browser, SEED.paula.email, SEED.paula.password);
  const name = unique("Fim de Festa");
  const id = await createPublishedEvent(org.page, { name, venue: "Bar da Esquina", capacity: "5", price: "50,00" });

  const first = await buyAndCode(paula.page, id, name, "4000000000000001");
  await waitStatus(paula.page, first, "confirmado", 8000);
  const boughtAt = Date.now();
  const second = await buyAndCode(paula.page, id, name, "4000000000000003");

  await cancelFromManagement(org.page, id);
  expect(Date.now() - boughtAt).toBeLessThan(30_000);
  await waitStatus(paula.page, first, "estornado", 10_000);
  await waitStatus(paula.page, second, "cancelado", 10_000);

  // Depois da janela da resposta lenta (30–40 s), nada muda.
  const wait = 45_000 - (Date.now() - boughtAt);
  if (wait > 0) await paula.page.waitForTimeout(wait);
  await paula.page.reload();
  await expect(rowByCode(paula.page, second)).toContainText("cancelado");
  await expect(rowByCode(paula.page, second)).not.toContainText("confirmado");
  await expect(rowByCode(paula.page, first)).toContainText("estornado");
  await org.ctx.close();
  await paula.ctx.close();
});
