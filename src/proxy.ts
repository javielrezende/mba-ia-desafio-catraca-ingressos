import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getSessionUser } from "@/server/auth/session";
import { MESSAGES } from "@/lib/validation";
import { isValidPartnerKey } from "@/server/partner-keys";

/**
 * Guardas centralizadas (rodam antes de qualquer rota, inclusive as que as próximas
 * features criarem):
 * - `/organizador` e abaixo: visitante -> /entrar?next=…; participante -> 403; organizador segue.
 * - `/api/partner/*`: sem `X-Api-Key` ou chave desconhecida -> 401 {"error":"unauthorized"}.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/api/partner" || pathname.startsWith("/api/partner/")) {
    const ok = await isValidPartnerKey(request.headers.get("x-api-key"));
    if (!ok) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // /organizador e tudo abaixo
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);

  if (!user) {
    const target = `/entrar?next=${encodeURIComponent(pathname + search)}`;
    const method = request.method.toUpperCase();
    const status = method === "GET" || method === "HEAD" ? 307 : 303;
    // URL absoluta na origem da requisição; o Next devolve o `Location` relativo à mesma origem.
    const response = NextResponse.redirect(new URL(target, request.url), status);
    if (token) response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  if (user.role !== "organizer") {
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      // Envio forçado (ex.: Server Action) por participante: 403 direto. Um rewrite para a página
      // de acesso negado faria o Next responder 409 "Server Action unavailable".
      return new NextResponse(MESSAGES.organizerOnly, {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    return NextResponse.rewrite(new URL("/acesso-negado", request.url), { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/organizador", "/organizador/:path*", "/api/partner", "/api/partner/:path*"],
};
