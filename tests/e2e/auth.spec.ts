import { expect, test } from "@playwright/test";
import { SEED, header, signIn, signOut, uniqueEmail } from "./helpers";

test("e2e: cadastro novo fica logado e sobrevive ao reload", async ({ page }) => {
  const email = uniqueEmail("carla");
  await page.goto("/criar-conta");
  await page.getByLabel("Nome").fill("Carla Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("12345678");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(header(page)).toContainText("Olá, Carla Teste");
  await expect(header(page).getByRole("link", { name: "Meus ingressos" })).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Sair" })).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Entrar" })).toHaveCount(0);
  await expect(header(page).getByRole("link", { name: "Criar conta" })).toHaveCount(0);

  await page.reload();
  await expect(header(page)).toContainText("Olá, Carla Teste");
  await expect(header(page).getByRole("button", { name: "Sair" })).toBeVisible();

  // Conta criada pelo cadastro é sempre de participante.
  await page.goto("/organizador");
  await expect(page.getByRole("heading", { name: "Acesso restrito a organizadores." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Área do organizador" })).toHaveCount(0);
});

test("e2e: cadastro com e-mail existente (qualquer caixa) é rejeitado", async ({ page }) => {
  for (const email of [SEED.paula.email, SEED.paula.email.toUpperCase().replace("@CATRACA.LOCAL", "@catraca.local")]) {
    await page.goto("/criar-conta");
    await page.getByLabel("Nome").fill("Outra Pessoa");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill("12345678");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText("Este e-mail já está em uso.")).toBeVisible();
    await expect(page).toHaveURL(/\/criar-conta$/);
    await expect(header(page).getByRole("link", { name: "Entrar" })).toBeVisible();
    await expect(header(page).getByRole("link", { name: "Criar conta" })).toBeVisible();
  }
});

test("e2e: senha de 7 caracteres é rejeitada e os campos ficam preenchidos", async ({ page }) => {
  await page.goto("/criar-conta");
  await page.getByLabel("Nome").fill("Carla Teste");
  await page.getByLabel("E-mail").fill("carla.curta@example.com");
  await page.getByLabel("Senha").fill("1234567");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("A senha precisa ter pelo menos 8 caracteres.")).toBeVisible();
  await expect(page).toHaveURL(/\/criar-conta$/);
  await expect(page.getByLabel("Nome")).toHaveValue("Carla Teste");
  await expect(page.getByLabel("E-mail")).toHaveValue("carla.curta@example.com");
});

test("e2e: nenhuma opção de cadastro de organizador", async ({ page }) => {
  for (const path of ["/", "/entrar", "/criar-conta"]) {
    await page.goto(path);
    await expect(page.getByText(/organizador/i)).toHaveCount(0);
  }
  await page.goto("/criar-conta");
  const form = page.locator("main form");
  await expect(form.locator("input:not([type=hidden]), select, textarea")).toHaveCount(3);
  await expect(page.getByLabel("Nome")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeVisible();
});

test("e2e: participante e organizadores da seed entram e saem", async ({ page }) => {
  await signIn(page, SEED.paula.email, SEED.paula.password);
  await expect(page).toHaveURL(/\/$/);
  await expect(header(page)).toContainText("Olá, Paula Participante");
  await expect(header(page).getByRole("link", { name: "Meus ingressos" })).toBeVisible();
  await signOut(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(header(page).getByRole("link", { name: "Meus ingressos" })).toHaveCount(0);

  for (const org of [SEED.orgA, SEED.orgB]) {
    await signIn(page, org.email, org.password);
    await expect(page).toHaveURL(/\/organizador$/);
    await expect(page.getByRole("heading", { name: "Área do organizador" })).toBeVisible();
    await expect(header(page)).toContainText(`Olá, ${org.name}`);
    await signOut(page);
  }
});

test("e2e: entrada com senha errada mostra mensagem genérica", async ({ page }) => {
  await signIn(page, SEED.paula.email, "senha-errada");
  await expect(page).toHaveURL(/\/entrar/);
  const wrongPassword = await page.getByRole("main").getByRole("alert").textContent();
  expect(wrongPassword?.trim()).toBe("E-mail ou senha inválidos.");

  await signIn(page, "ninguem@example.com", SEED.paula.password);
  await expect(page).toHaveURL(/\/entrar/);
  const unknownEmail = await page.getByRole("main").getByRole("alert").textContent();
  expect(unknownEmail?.trim()).toBe(wrongPassword?.trim());
  await expect(header(page).getByRole("link", { name: "Entrar" })).toBeVisible();
});
