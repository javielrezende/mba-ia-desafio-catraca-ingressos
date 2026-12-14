import Link from "next/link";
import { EventStatus } from "@/components/event-status";
import { formatDateTime } from "@/lib/datetime";
import { requireOrganizer } from "@/server/auth/session";
import { listEventsByOrganizer } from "@/server/events/events";

export const metadata = { title: "Organizador · Catraca" };
export const dynamic = "force-dynamic";

export default async function OrganizerHomePage() {
  const organizer = await requireOrganizer("/organizador");
  const list = await listEventsByOrganizer(organizer.id);

  return (
    <section>
      <div className="page-head">
        <h1>Área do organizador</h1>
        <Link href="/organizador/eventos/novo" className="button">
          Novo evento
        </Link>
      </div>
      <h2>Meus eventos</h2>
      {list.length === 0 ? (
        <p className="muted">Você ainda não tem eventos.</p>
      ) : (
        <table className="table" aria-label="Meus eventos">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">Data</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((event) => (
              <tr key={event.id}>
                <td>
                  <Link href={`/organizador/eventos/${event.id}`}>{event.name}</Link>
                </td>
                <td>{formatDateTime(event.startsAt)}</td>
                <td>
                  <EventStatus status={event.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
