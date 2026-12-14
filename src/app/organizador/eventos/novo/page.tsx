import Link from "next/link";
import { EventForm } from "@/components/event-form";
import { requireOrganizer } from "@/server/auth/session";

export const metadata = { title: "Novo evento · Catraca" };
export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  await requireOrganizer("/organizador/eventos/novo");
  return (
    <section className="card form-card">
      <p>
        <Link href="/organizador">← Meus eventos</Link>
      </p>
      <h1>Novo evento</h1>
      <EventForm mode="create" />
    </section>
  );
}
