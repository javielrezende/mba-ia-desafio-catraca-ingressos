import Link from "next/link";
import { safeNext } from "@/lib/safe-next";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Entrar · Catraca" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : undefined);

  return (
    <section className="card auth-card">
      <h1>Entrar</h1>
      <SignInForm next={next ?? ""} />
      <p className="muted">
        Ainda não tem conta?{" "}
        <Link href={next ? `/criar-conta?next=${encodeURIComponent(next)}` : "/criar-conta"}>Criar conta</Link>
      </p>
    </section>
  );
}
