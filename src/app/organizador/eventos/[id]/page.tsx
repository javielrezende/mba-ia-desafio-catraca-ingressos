import Link from "next/link";
import { notFound } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { EventPanel } from "@/components/event-panel";
import { EventStatus } from "@/components/event-status";
import { formatDateTime, toLocalInputValue } from "@/lib/datetime";
import { centsToInputValue, formatBRL } from "@/lib/money";
import { requireOrganizer } from "@/server/auth/session";
import { getEventForOrganizer } from "@/server/events/events";
import { getEventPanel } from "@/server/panel/panel";
import { CheckInForm } from "./check-in-form";
import { CancelEventLink, ConfirmCancelForm, PublishEventForm } from "./event-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Gestão do evento · Catraca" };

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManageEventPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const managePath = `/organizador/eventos/${encodeURIComponent(id)}`;
  const organizer = await requireOrganizer(managePath);
  const event = await getEventForOrganizer(organizer.id, id);
  if (!event) notFound();
  // Painel (F07): lido só depois da checagem de dono; a consulta também filtra pelo dono (BR-09).
  const panel = await getEventPanel(organizer.id, event.id);
  if (!panel) notFound();

  const query = await searchParams;
  const confirming = event.status === "published" && query.cancelar === "1";

  return (
    <article className="manage">
      <p>
        <Link href="/organizador">← Meus eventos</Link>
      </p>
      <div className="page-head">
        <h1>{event.name}</h1>
        <EventStatus status={event.status} />
      </div>

      <section className="card" aria-labelledby="resumo-title">
        <h2 id="resumo-title">Resumo</h2>
        <dl className="summary">
          <div>
            <dt>Status</dt>
            <dd>
              <EventStatus status={event.status} />
            </dd>
          </div>
          <div>
            <dt>Data e hora de início</dt>
            <dd>{formatDateTime(event.startsAt)}</dd>
          </div>
          <div>
            <dt>Local</dt>
            <dd>{event.venue}</dd>
          </div>
          <div>
            <dt>Lotação</dt>
            <dd data-testid="event-capacity">{event.capacity}</dd>
          </div>
          <div>
            <dt>Preço</dt>
            <dd>{formatBRL(event.priceCents)}</dd>
          </div>
        </dl>
      </section>

      {event.status === "cancelled" ? (
        <p role="note" className="notice notice--cancelled">
          Este evento foi cancelado.
        </p>
      ) : (
        <>
          <section className="card" aria-labelledby="acoes-title">
            <h2 id="acoes-title">Ações</h2>
            {event.status === "draft" ? <PublishEventForm eventId={event.id} /> : null}
            {event.status === "published" && !confirming ? (
              <CancelEventLink href={`${managePath}?cancelar=1`} />
            ) : null}
            {confirming ? <ConfirmCancelForm eventId={event.id} backHref={managePath} /> : null}
          </section>

          <section className="card form-card" aria-labelledby="editar-title">
            <h2 id="editar-title">Editar evento</h2>
            <EventForm
              mode="edit"
              eventId={event.id}
              initialValues={{
                name: event.name,
                startsAt: toLocalInputValue(event.startsAt),
                venue: event.venue,
                capacity: String(event.capacity),
                price: centsToInputValue(event.priceCents),
              }}
            />
          </section>
        </>
      )}

      {/* Check-in (F05): disponível em qualquer status do evento (BR-01, BR-09). */}
      <section id="check-in" className="card form-card" aria-labelledby="checkin-title">
        <h2 id="checkin-title">Check-in</h2>
        <CheckInForm eventId={event.id} />
      </section>

      {/* Painel (F07): em qualquer status do evento (BR-10). */}
      <EventPanel panel={panel} />
    </article>
  );
}
