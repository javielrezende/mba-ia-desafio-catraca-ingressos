import Link from "next/link";

export const metadata = { title: "Acesso negado · Catraca" };

export default function AccessDeniedPage() {
  return (
    <section className="card">
      <h1>Acesso restrito a organizadores.</h1>
      <p>
        <Link href="/">Voltar para a vitrine</Link>
      </p>
    </section>
  );
}
