/**
 * HTTP da API de parceiros (BR-13 da F04): toda resposta é JSON sem cache, e os corpos de erro
 * são exatamente `{"error":"<código>"}`.
 */

export const PARTNER_ERRORS = {
  unauthorized: 401,
  invalid_request: 422,
  event_not_available: 404,
  sold_out: 409,
  ticket_not_found: 404,
  internal_error: 500,
} as const;

export type PartnerErrorCode = keyof typeof PARTNER_ERRORS;

const NO_STORE = { "Cache-Control": "no-store" };

export function partnerJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

export function partnerError(code: PartnerErrorCode, status: number = PARTNER_ERRORS[code]): Response {
  return Response.json({ error: code }, { status, headers: NO_STORE });
}

/** Tamanho máximo aceito para o corpo da requisição (A-05). */
export const MAX_BODY_BYTES = 16 * 1024;

/**
 * Lê o corpo como texto (sem depender do `Content-Type`) e faz `JSON.parse`. Qualquer falha —
 * corpo ausente, acima de 16 KiB, JSON mal formado — devolve `{ ok: false }`.
 */
export async function readJsonBody(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false };
  }
  if (!text || Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

/** Envolve um handler: exceção inesperada vira 500 `{"error":"internal_error"}` com log. */
export async function withPartnerErrors(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    console.error("[partner-api] erro inesperado", error);
    return partnerError("internal_error");
  }
}
