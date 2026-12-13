import { forbidden } from "next/navigation";

export const metadata = { title: "Acesso negado · Catraca" };
export const dynamic = "force-dynamic";

// O proxy reescreve para cá o participante que abre a área de organizador; a página
// responde 403 e renderiza `src/app/forbidden.tsx` ("Acesso restrito a organizadores.").
export default function AccessDeniedPage(): never {
  forbidden();
}
