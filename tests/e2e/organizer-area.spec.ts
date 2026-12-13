import { expect, test } from "@playwright/test";
import { SEED, header, signIn, signOut } from "./helpers";

test("e2e: visitante e participante não veem a área", async ({ page, request }) => {
  const visitor = await request.get("/organizador", { maxRedirects: 0 });
  expect(visitor.status()).toBe(307);
  expect(visitor.headers()["location"]).toBe("/entrar?next=%2Forganizador");
  expect(await visitor.text()).not.toContain("Área do organizador");

  const deep = await request.get("/organizador/eventos/evt_inexistente", { maxRedirects: 0 });
  expect(deep.status()).toBe(307);
  expect(deep.headers()["location"]).toBe("/entrar?next=%2Forganizador%2Feventos%2Fevt_inexistente");

  await page.goto("/organizador");
  await expect(page).toHaveURL(/\/entrar\?next=%2Forganizador$/);
  await expect(page.getByText("Área do organizador")).toHaveCount(0);

  await signIn(page, SEED.paula.email, SEED.paula.password);
  await expect(header(page)).toContainText("Olá, Paula Participante");
  const response = await page.goto("/organizador");
  expect(response?.status()).toBe(403);
  await expect(page.getByText("Acesso restrito a organizadores.")).toBeVisible();
  await expect(page.getByText("Área do organizador")).toHaveCount(0);

  const deepAsParticipant = await page.goto("/organizador/eventos/evt_inexistente");
  expect(deepAsParticipant?.status()).toBe(403);
  await expect(page.getByText("Acesso restrito a organizadores.")).toBeVisible();
});

test("e2e: entrada a partir do redirecionamento volta à área e saída perde o acesso", async ({ page }) => {
  await page.goto("/organizador");
  await expect(page).toHaveURL(/\/entrar/);
  await page.getByLabel("E-mail").fill(SEED.orgA.email);
  await page.getByLabel("Senha").fill(SEED.orgA.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/organizador$/);
  await expect(page.getByRole("heading", { name: "Área do organizador" })).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Área do organizador" })).toBeVisible();

  await signOut(page);
  await page.goto("/organizador");
  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByRole("heading", { name: "Área do organizador" })).toHaveCount(0);
});
