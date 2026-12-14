import Link from "next/link";
import { safeNext } from "@/lib/safe-next";
import { SignUpForm } from "./sign-up-form";

export const metadata = { title: "Criar conta · Catraca" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : undefined);

  return (
    <section className="card auth-card">
      <h1>Criar conta</h1>
      <SignUpForm next={next ?? ""} />
      <p className="muted">
        Já tem conta? <Link href={next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar"}>Entrar</Link>
      </p>
    </section>
  );
}
