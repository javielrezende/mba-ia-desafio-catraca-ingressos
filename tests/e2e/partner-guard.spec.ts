import { expect, test } from "@playwright/test";
import { SEED } from "./helpers";

const calls = [
  { method: "GET", path: "/api/partner/events" },
  { method: "POST", path: "/api/partner/events/qualquer/purchases", data: {} },
  { method: "GET", path: "/api/partner/tickets/qualquer" },
] as const;

test("e2e: health-check", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.text()).toBe('{"status":"ok"}');
});

test("e2e: guarda de parceiro", async ({ request }) => {
  for (const key of [undefined, "chave-errada"]) {
    for (const call of calls) {
      const response = await request.fetch(call.path, {
        method: call.method,
        headers: key ? { "X-Api-Key": key } : {},
        data: "data" in call ? call.data : undefined,
      });
      expect(response.status()).toBe(401);
      expect(response.headers()["content-type"]).toMatch(/^application\/json/);
      expect(await response.text()).toBe('{"error":"unauthorized"}');
    }
  }

  // Com a chave da seed, as três rotas reais respondem (nenhuma 401 nem o fallback `not_found`).
  for (const call of calls) {
    const response = await request.fetch(call.path, {
      method: call.method,
      headers: { "X-Api-Key": SEED.partnerKey },
      data: "data" in call ? call.data : undefined,
    });
    expect(response.status()).not.toBe(401);
    expect(response.headers()["content-type"]).toMatch(/^application\/json/);
    expect(await response.text()).not.toBe('{"error":"not_found"}');
  }

  // Caminho desconhecido continua no catch-all.
  const unknown = await request.get("/api/partner/desconhecido", { headers: { "X-Api-Key": SEED.partnerKey } });
  expect(unknown.status()).toBe(404);
  expect(await unknown.text()).toBe('{"error":"not_found"}');
});
