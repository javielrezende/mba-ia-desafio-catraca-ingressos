import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, deleteSession } from "@/server/auth/session";

export const dynamic = "force-dynamic";

/**
 * "Sair" do cabeçalho. É um POST para um endereço próprio (e não uma Server Action, que é
 * enviada ao endereço da página atual) para que a guarda de `/organizador/*` possa recusar com
 * 403 qualquer envio de participante sob esse prefixo sem impedir a saída a partir da página de
 * acesso negado.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get("origin");
  if (origin && origin !== "null" && new URL(origin).host !== request.headers.get("host")) {
    return new NextResponse("Origem inválida.", { status: 403 });
  }
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  store.delete(SESSION_COOKIE);
  // `Location` relativo: o navegador volta para a vitrine na mesma origem em que está.
  const response = new NextResponse(null, { status: 303, headers: { Location: "/" } });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
