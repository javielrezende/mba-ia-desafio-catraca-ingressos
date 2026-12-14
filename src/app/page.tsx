import Link from "next/link";
import { formatDateTime } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import { availableSeats, seatsLabel } from "@/lib/seats";
import { TICKET_MESSAGES } from "@/lib/validation";
import { listEventsOnSale } from "@/server/storefront/storefront";

export const dynamic = "force-dynamic";

export default async function ShowcasePage() {
  const list = await listEventsOnSale();

  return (
    <section>
      <h1>Eventos à venda</h1>
      {list.length === 0 ? (
        <p className="muted">{TICKET_MESSAGES.noEventsOnSale}</p>
      ) : (
        <ul className="showcase" aria-label="Eventos à venda">
          {list.map((event) => {
            const seats = availableSeats(event);
            const href = `/eventos/${event.id}`;
            const titleId = `evento-${event.id}`;
            return (
              <li key={event.id}>
                <article className="card event-card" aria-labelledby={titleId} data-testid="event-card">
                  <h2 id={titleId} className="event-card__title">
                    <Link href={href}>{event.name}</Link>
                  </h2>
                  <dl className="event-card__facts">
                    <div>
                      <dt>Data e hora</dt>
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
                  </dl>
                  <p className="event-card__seats">{seatsLabel(seats)}</p>
                  {seats > 0 ? (
                    <Link href={href} className="button" aria-describedby={titleId}>
                      Comprar ingresso
                    </Link>
                  ) : (
                    <p className="sold-out">{TICKET_MESSAGES.soldOut}</p>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
