// Fallback da API de parceiros: qualquer caminho sob `/api/partner/` que não seja uma das três
// rotas reais da F04 (`events`, `events/[eventId]/purchases`, `tickets/[ticketId]`) responde 404
// `{"error":"not_found"}`. As rotas reais têm precedência sobre este catch-all. A autenticação por
// `X-Api-Key` acontece antes, no `src/proxy.ts`, e não muda.

export const dynamic = "force-dynamic";

function notFound(): Response {
  return Response.json({ error: "not_found" }, { status: 404 });
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const HEAD = notFound;
export const OPTIONS = notFound;
