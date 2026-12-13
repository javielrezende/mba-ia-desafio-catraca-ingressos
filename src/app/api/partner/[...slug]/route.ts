// Fallback da API de parceiros: rotas ainda não implementadas respondem 404.
// A autenticação por `X-Api-Key` acontece antes, no `src/proxy.ts`. As rotas específicas
// da F04 têm precedência sobre este catch-all.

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
