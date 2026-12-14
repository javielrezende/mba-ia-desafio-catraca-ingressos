import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTime } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import { availableSeats, seatsLabel } from "@/lib/seats";
import { TICKET_MESSAGES } from "@/lib/validation";
import { getCurrentUser } from "@/server/auth/session";
import { getEventOnSale } from "@/server/storefront/storefront";
import { PurchaseForm } from "./purchase-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Evento · Catraca" };

type PageProps = { params: Promise<{ id: string }> };

export default async function PublicEventPage({ params }: PageProps) {
  const { id } = await params;
  const event = await getEventOnSale(id);
  if (!event) notFound();

  const user = await getCurrentUser();
  const seats = availableSeats(event);
  const signInHref = `/entrar?next=${encodeURIComponent(`/eventos/${event.id}`)}`;

  let purchase: React.ReactNode;
  if (seats === 0) {
    purchase = <p className="sold-out">{TICKET_MESSAGES.soldOut}</p>;
  } else if (!user) {
    purchase = (
      <Link href={signInHref} className="button">
        Comprar ingresso
      </Link>
    );
  } else if (user.role !== "participant") {
    purchase = (
      <p role="note" className="notice notice--info">
        {TICKET_MESSAGES.participantsOnly}
      </p>
    );
  } else {
    purchase = <PurchaseForm eventId={event.id} />;
  }

  return (
    <article className="event-page">
      <p>
        <Link href="/">← Eventos à venda</Link>
      </p>
      <h1>{event.name}</h1>
      <section className="card" aria-labelledby="detalhes-title">
        <h2 id="detalhes-title">Detalhes</h2>
        <dl className="summary">
          <div>
            <dt>Data e hora de início</dt>
            <dd>{formatDateTime(event.startsAt)}</dd>
          </div>
          <div>
            <dt>Local</dt>
            <dd>{event.venue}</dd>
          </div>
          <div>
            <dt>Preço</dt>
            <dd>{formatBRL(event.priceCents)}</dd>
          </div>
          <div>
            <dt>Vagas</dt>
            <dd data-testid="event-seats">{seatsLabel(seats)}</dd>
          </div>
        </dl>
      </section>
      <section className="card form-card" aria-labelledby="compra-title">
        <h2 id="compra-title">Comprar</h2>
        {purchase}
      </section>
    </article>
  );
}
