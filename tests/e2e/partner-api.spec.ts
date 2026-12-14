import { expect, test, type APIRequestContext, type Browser } from "@playwright/test";
import {
  SEED,
  buyTicket,
  createEvent,
  createPublishedEvent,
  partnerRequest,
  signInAndWait,
  unique,
} from "./helpers";

type PartnerEvent = { id: string; name: string; startsAt: string; priceCents: number; availableSeats: number };
type Purchase = { ticketId: string; code: string; status: string };
type Ticket = { ticketId: string; code: string; eventId: string; status: string; checkedIn: boolean };

async function listEvents(request: APIRequestContext): Promise<PartnerEvent[]> {
  const r = await partnerRequest(request, "GET", "/events");
  expect(r.status).toBe(200);
  return r.json as PartnerEvent[];
}

async function seatsOf(request: APIRequestContext, id: string): Promise<number | undefined> {
  return (await listEvents(request)).find((e) => e.id === id)?.availableSeats;
}

async function buy(request: APIRequestContext, eventId: string, cardNumber: string, buyerEmail = "ana@example.com") {
  return partnerRequest(request, "POST", `/events/${eventId}/purchases`, { buyerEmail, cardNumber });
}

async function ticketStatus(request: APIRequestContext, ticketId: string): Promise<string> {
  const r = await partnerRequest(request, "GET", `/tickets/${ticketId}`);
  return (r.json as Ticket).status;
}

async function orgSession(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, SEED.orgA.email, SEED.orgA.password);
  return { ctx, page };
}

test("e2e: listagem, compra e consulta pela API", async ({ request, browser }) => {
  const list = await listEvents(request);
  for (const item of list) {
    expect(Object.keys(item)).toEqual(["id", "name", "startsAt", "priceCents", "availableSeats"]);
    expect(item.startsAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  }
  expect(list.find((e) => e.id === "evt_seedarascunho")).toBeUndefined();
  expect(list.find((e) => e.id === "evt_seedacancelado")).toBeUndefined();

  const seed = await partnerRequest(request, "GET", "/tickets/tkt_seedmeetup1");
  expect(seed.status).toBe(200);
  expect(Object.keys(seed.json as object)).toEqual(["ticketId", "code", "eventId", "status", "checkedIn"]);
  expect(seed.json).toMatchObject({ ticketId: "tkt_seedmeetup1", code: "SEEDMTA2", eventId: "evt_seedaocupado", checkedIn: false });

  const org = await orgSession(browser);
  const id = await createPublishedEvent(org.page, { name: unique("API Fluxo"), capacity: "2", price: "30,00" });
  expect(await seatsOf(request, id)).toBe(2);

  const started = Date.now();
  const purchase = await buy(request, id, "4000000000000003");
  expect(Date.now() - started).toBeLessThan(2000);
  expect(purchase.status).toBe(202);
  const p = purchase.json as Purchase;
  expect(Object.keys(p)).toEqual(["ticketId", "code", "status"]);
  expect(p.status).toBe("pending");
  expect(p.code).toMatch(/^[A-Z0-9]{8}$/);
  expect(await seatsOf(request, id)).toBe(1);

  const lookup = await partnerRequest(request, "GET", `/tickets/${p.ticketId}`);
  expect(lookup.json).toEqual({ ticketId: p.ticketId, code: p.code, eventId: id, status: "pending", checkedIn: false });

  const invalid = await partnerRequest(request, "POST", `/events/${id}/purchases`, '{"buyerEmail":');
  expect(invalid.status).toBe(422);
  expect(invalid.text).toBe('{"error":"invalid_request"}');

  const missing = await partnerRequest(request, "GET", "/tickets/tkt_inexistente0000");
  expect(missing.status).toBe(404);
  expect(missing.text).toBe('{"error":"ticket_not_found"}');
  await org.ctx.close();
});

test("e2e: compra pela API não aparece em Meus ingressos", async ({ request, browser }) => {
  const org = await orgSession(browser);
  const name = unique("Sem Vinculo");
  const id = await createPublishedEvent(org.page, { name, capacity: "2", price: "30,00" });
  await org.ctx.close();

  const purchase = await buy(request, id, "4000000000000001", SEED.paula.email);
  expect(purchase.status).toBe(202);
  const p = purchase.json as Purchase;

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, SEED.paula.email, SEED.paula.password);
  await page.goto("/meus-ingressos");
  await expect(page.locator("main")).not.toContainText(name);
  await expect(page.locator("main")).not.toContainText(p.code);
  await expect.poll(() => ticketStatus(request, p.ticketId), { timeout: 8000 }).toBe("confirmed");
  await ctx.close();
});

test("e2e: catálogo da API segue publicação e cancelamento", async ({ request, browser }) => {
  const org = await orgSession(browser);
  const closedId = await createPublishedEvent(org.page, { name: unique("Encerrado"), capacity: "2", price: "20,00" });
  expect(await seatsOf(request, closedId)).toBe(2);

  const name = unique("Catálogo");
  await createEvent(org.page, { name, capacity: "2", price: "100,00" });
  const id = org.page.url().split("/").pop()!;
  expect((await listEvents(request)).some((e) => e.id === id)).toBe(false);

  await org.page.getByRole("button", { name: "Publicar" }).click();
  await expect(org.page.getByRole("region", { name: "Resumo" })).toContainText("Publicado");
  const published = (await listEvents(request)).find((e) => e.id === id);
  expect(published).toMatchObject({ priceCents: 10000, availableSeats: 2 });

  await org.page.goto(`/organizador/eventos/${closedId}`);
  await org.page.getByRole("link", { name: "Cancelar evento" }).click();
  await org.page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(org.page.getByRole("region", { name: "Resumo" })).toContainText("Cancelado");
  expect((await listEvents(request)).some((e) => e.id === closedId)).toBe(false);

  const r = await buy(request, closedId, "4000000000000001");
  expect(r.status).toBe(404);
  expect(r.text).toBe('{"error":"event_not_available"}');
  await org.ctx.close();
});

test("e2e: vitrine e API dividem a lotação, e a recusa devolve a vaga", async ({ request, browser }) => {
  test.setTimeout(120_000);
  const org = await orgSession(browser);
  const id = await createPublishedEvent(org.page, { name: unique("Ultimas Vagas"), capacity: "2", price: "30,00" });
  await org.ctx.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAndWait(page, SEED.paula.email, SEED.paula.password);
  await buyTicket(page, id, "4000000000000001");
  await expect(page).toHaveURL(/\/meus-ingressos/);

  const t2 = await buy(request, id, "4000000000000004", "t2@example.com");
  expect(t2.status).toBe(202);
  const t2At = Date.now();
  const t2Id = (t2.json as Purchase).ticketId;
  expect(await seatsOf(request, id)).toBe(0);

  const refused = await buy(request, id, "4000000000000001");
  expect(refused.status).toBe(409);
  expect(refused.text).toBe('{"error":"sold_out"}');
  await page.goto(`/eventos/${id}`);
  await expect(page.getByText("Ingressos esgotados", { exact: true })).toBeVisible();
  expect(Date.now() - t2At).toBeLessThan(30_000);
  expect(await ticketStatus(request, t2Id)).toBe("pending");

  await expect.poll(() => ticketStatus(request, t2Id), { timeout: 50_000, intervals: [1000] }).toBe("declined");
  expect(await seatsOf(request, id)).toBe(1);

  const t3 = await buy(request, id, "4000000000000001");
  expect(t3.status).toBe(202);
  await expect.poll(() => ticketStatus(request, (t3.json as Purchase).ticketId), { timeout: 5000 }).toBe("confirmed");
  await ctx.close();
});
