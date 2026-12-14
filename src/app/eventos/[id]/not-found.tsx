import Link from "next/link";

export default function PublicEventNotFound() {
  return (
    <section className="card">
      <h1>Evento não encontrado.</h1>
      <p>
        <Link href="/">Ver eventos à venda</Link>
      </p>
    </section>
  );
}
