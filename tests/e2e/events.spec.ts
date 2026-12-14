import { expect, test, type Page } from "@playwright/test";
import { SEED, createEvent, displayDateTime, futureLocalDateTime, signIn, unique } from "./helpers";

function summary(page: Page) {
  return page.getByRole("region", { name: "Resumo" });
}

function row(page: Page, name: string) {
  return page.getByRole("row").filter({ hasText: name });
}

test.beforeEach(async ({ page }) => {
  await signIn(page, SEED.orgA.email, SEED.orgA.password);
  await expect(page).toHaveURL(/\/organizador$/);
});

test("e2e: cria evento e cai na gestão como Rascunho", async ({ page }) => {
  const name = unique("Show de Teste");
  const startsAt = futureLocalDateTime(30);
  await createEvent(page, { name, startsAt, venue: "Bar Teste", capacity: "2", price: "100,00" });
  await expect(summary(page)).toContainText("Rascunho");
  await expect(summary(page)).toContainText("Bar Teste");
  await expect(summary(page)).toContainText("R$ 100,00");
  await expect(page.getByTestId("event-capacity")).toHaveText("2");
  await expect(summary(page)).toContainText(displayDateTime(startsAt));
  await expect(page.getByRole("button", { name: "Publicar" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cancelar evento" })).toHaveCount(0);

  await page.goto("/organizador");
  await expect(row(page, name)).toContainText("Rascunho");
  await expect(row(page, name)).toContainText(displayDateTime(startsAt));
});

test("e2e: mensagens de validação na criação", async ({ page }) => {
  await page.goto("/organizador");
  const before = await page.getByRole("row").count();

  await page.goto("/organizador/eventos/novo");
  await page.getByRole("button", { name: "Criar evento" }).click();
  for (const message of [
    "Informe o nome do evento.",
    "Informe a data e hora de início.",
    "Informe o local do evento.",
    "A lotação precisa ser um número inteiro de pelo menos 1.",
    "Informe o preço do evento.",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  await expect(page).toHaveURL(/\/organizador\/eventos\/novo$/);

  const name = unique("Evento Inválido");
  await page.getByLabel("Nome").fill(name);
  await page.getByLabel("Data e hora de início").fill(futureLocalDateTime(-1));
  await page.getByLabel("Local").fill("Bar Teste");
  await page.getByLabel("Lotação").fill("1,5");
  await page.getByLabel("Preço (R$)").fill("0,00");
  await page.getByRole("button", { name: "Criar evento" }).click();
  await expect(page.getByText("A data de início precisa estar no futuro.")).toBeVisible();
  await expect(page.getByText("A lotação precisa ser um número inteiro de pelo menos 1.")).toBeVisible();
  await expect(page.getByText("O preço precisa ser maior que zero.")).toBeVisible();
  await expect(page.getByLabel("Nome")).toHaveValue(name);

  await page.goto("/organizador");
  expect(await page.getByRole("row").count()).toBe(before);
  await expect(page.getByText(name)).toHaveCount(0);
});

test("e2e: publica, edita e cancela com confirmação", async ({ page }) => {
  const name = unique("Ciclo");
  await createEvent(page, { name });
  const url = page.url();

  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(summary(page)).toContainText("Publicado");
  await expect(page.getByRole("button", { name: "Publicar" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cancelar evento" })).toBeVisible();

  await page.getByLabel("Lotação").fill("3");
  await page.getByLabel("Preço (R$)").fill("120,00");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Alterações salvas.")).toBeVisible();
  await expect(page.getByTestId("event-capacity")).toHaveText("3");
  await expect(summary(page)).toContainText("R$ 120,00");
  await expect(summary(page)).toContainText("Publicado");

  await page.getByLabel("Lotação").fill("0");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("A lotação precisa ser um número inteiro de pelo menos 1.")).toBeVisible();
  await expect(page.getByText("Alterações salvas.")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("event-capacity")).toHaveText("3");

  await page.getByRole("link", { name: "Cancelar evento" }).click();
  await expect(page.getByText("O cancelamento é irreversível.")).toBeVisible();
  await expect(summary(page)).toContainText("Publicado");
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page).toHaveURL(url);
  await expect(summary(page)).toContainText("Cancelado");
  await expect(page.getByText("Este evento foi cancelado.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar alterações" })).toHaveCount(0);
  // O único campo que resta é o "Código do ingresso" do check-in (F05, disponível em evento cancelado).
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await expect(page.getByLabel("Nome")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Publicar" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cancelar evento" })).toHaveCount(0);

  await page.goto("/organizador");
  await expect(row(page, name)).toContainText("Cancelado");
});

test("e2e: rascunho ignora ?cancelar=1", async ({ page }) => {
  const name = unique("Rascunho");
  await createEvent(page, { name });
  await page.goto(`${page.url()}?cancelar=1`);
  await expect(summary(page)).toContainText("Rascunho");
  await expect(page.getByRole("button", { name: "Confirmar cancelamento" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cancelar evento" })).toHaveCount(0);
});

test("e2e: aba antiga não edita evento cancelado", async ({ page, context }) => {
  const name = unique("Aba Antiga");
  await createEvent(page, { name });
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(summary(page)).toContainText("Publicado");
  const url = page.url();

  const second = await context.newPage();
  await second.goto(url);
  await expect(second.getByRole("button", { name: "Salvar alterações" })).toBeVisible();

  await page.getByRole("link", { name: "Cancelar evento" }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(summary(page)).toContainText("Cancelado");

  await second.getByLabel("Nome").fill("Show Ressuscitado");
  await second.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(second.getByText("Este evento foi cancelado e não pode ser alterado.")).toBeVisible();
  await expect(second.getByText("Alterações salvas.")).toHaveCount(0);
  await second.reload();
  await expect(summary(second)).toContainText("Cancelado");
  await expect(second.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(second.getByText("Show Ressuscitado")).toHaveCount(0);
});
