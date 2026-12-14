import Link from "next/link";
import { TicketStatus } from "@/components/ticket-status";
import { formatDateTime } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import { TICKET_MESSAGES } from "@/lib/validation";
import { requireParticipant } from "@/server/auth/session";
import { listStorefrontTicketsForUser } from "@/server/tickets/tickets";

export const metadata = { title: "Meus ingressos · Catraca" };
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MyTicketsPage({ searchParams }: PageProps) {
  const user = await requireParticipant("/meus-ingressos");
  const [list, query] = await Promise.all([listStorefrontTicketsForUser(user.id), searchParams]);
  const justBought = typeof query.compra === "string" && list.some((t) => t.id === query.compra);

  return (
    <section>
      <h1>Meus ingressos</h1>
      {justBought ? (
        <p role="status" className="form__success notice-gap">
          {TICKET_MESSAGES.purchased}
        </p>
      ) : null}
      {list.length === 0 ? (
        <p className="muted">
          {TICKET_MESSAGES.noTickets} <Link href="/">Ver eventos à venda</Link>
        </p>
      ) : (
        <div className="table-wrap">
          <table className="table" aria-label="Meus ingressos">
            <thead>
              <tr>
                <th scope="col">Evento</th>
                <th scope="col">Data do evento</th>
                <th scope="col">Valor pago</th>
                <th scope="col">Status</th>
                <th scope="col">Código</th>
              </tr>
            </thead>
            <tbody>
              {list.map((ticket) => (
                <tr key={ticket.id} data-testid="ticket-row">
                  <td>{ticket.eventName}</td>
                  <td>{formatDateTime(ticket.eventStartsAt)}</td>
                  <td>{formatBRL(ticket.priceCents)}</td>
                  <td>
                    <TicketStatus status={ticket.status} />
                  </td>
                  <td>
                    <code className="ticket-code">{ticket.code}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
