import { requireOrganizer } from "@/server/auth/session";

export const metadata = { title: "Organizador · Catraca" };

export default async function OrganizerHomePage() {
  await requireOrganizer("/organizador");
  return (
    <section>
      <h1>Área do organizador</h1>
      <p className="muted">Seus eventos aparecerão aqui.</p>
    </section>
  );
}
