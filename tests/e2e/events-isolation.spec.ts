import { expect, test } from "@playwright/test";
import { SEED, createEvent, header, signIn, signOut, unique } from "./helpers";

test("e2e: B, participante e visitante não veem o evento de A", async ({ page, request }) => {
  const name = unique("Evento Exclusivo da Ana");
  const venue = unique("Galpão da Ana");

  await signIn(page, SEED.orgA.email, SEED.orgA.password);
  await expect(page).toHaveURL(/\/organizador$/);
  await createEvent(page, { name, venue, capacity: "2", price: "100,00" });
  const url = page.url();
  const path = new URL(url).pathname;
  await page.goto("/organizador");
  await expect(page.getByText(name)).toBeVisible();
  await signOut(page);

  await signIn(page, SEED.orgB.email, SEED.orgB.password);
  await expect(page).toHaveURL(/\/organizador$/);
  await expect(page.getByText(name)).toHaveCount(0);
  const asB = await page.goto(url);
  expect(asB?.status()).toBe(404);
  await expect(page.getByText("Evento não encontrado.")).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
  await expect(page.getByText(venue)).toHaveCount(0);
  await expect(page.getByText("R$ 100,00")).toHaveCount(0);
  await signOut(page);

  await signIn(page, SEED.paula.email, SEED.paula.password);
  await expect(header(page)).toContainText("Olá, Paula Participante");
  const asPaula = await page.goto(url);
  expect(asPaula?.status()).toBe(403);
  await expect(page.getByText("Acesso restrito a organizadores.")).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
  await signOut(page);

  const visitor = await request.get(path, { maxRedirects: 0 });
  expect(visitor.status()).toBe(307);
  expect(visitor.headers()["location"]).toBe(`/entrar?next=${encodeURIComponent(path)}`);
  expect(await visitor.text()).not.toContain(name);
  await page.goto(url);
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await expect(page.getByText(name)).toHaveCount(0);
  await expect(page.getByText(venue)).toHaveCount(0);
});

test("e2e: a lista de cada organizador da seed só tem os próprios eventos", async ({ page }) => {
  await signIn(page, SEED.orgB.email, SEED.orgB.password);
  await expect(page).toHaveURL(/\/organizador$/);
  await expect(page.getByRole("link", { name: "Workshop do Bruno" })).toBeVisible();
  await expect(page.getByText("Show da Ana")).toHaveCount(0);
  await expect(page.getByText("Ensaio da Ana")).toHaveCount(0);
  await signOut(page);

  await signIn(page, SEED.orgA.email, SEED.orgA.password);
  await expect(page).toHaveURL(/\/organizador$/);
  await expect(page.getByText("Workshop do Bruno")).toHaveCount(0);
});
