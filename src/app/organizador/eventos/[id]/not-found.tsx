import Link from "next/link";

export default function EventNotFound() {
  return (
    <section className="card">
      <h1>Evento não encontrado.</h1>
      <p>
        <Link href="/organizador">Voltar para meus eventos</Link>
      </p>
    </section>
  );
}
