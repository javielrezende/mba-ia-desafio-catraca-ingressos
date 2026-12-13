import Link from "next/link";
import { signOutAction } from "@/server/auth/actions";
import { getCurrentUser } from "@/server/auth/session";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="brand">
          Catraca
        </Link>
        <nav aria-label="Menu principal" className="nav">
          {user ? (
            <>
              <span className="nav__greeting">Olá, {user.name}</span>
              {user.role === "organizer" ? (
                <Link href="/organizador" className="nav__link">
                  Área do organizador
                </Link>
              ) : (
                <Link href="/meus-ingressos" className="nav__link">
                  Meus ingressos
                </Link>
              )}
              <form action={signOutAction}>
                <button type="submit" className="button button--ghost">
                  Sair
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/entrar" className="nav__link">
                Entrar
              </Link>
              <Link href="/criar-conta" className="button">
                Criar conta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
