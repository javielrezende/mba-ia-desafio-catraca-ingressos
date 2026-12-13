import { requireParticipant } from "@/server/auth/session";

export const metadata = { title: "Meus ingressos · Catraca" };

export default async function MyTicketsPage() {
  await requireParticipant("/meus-ingressos");
  return (
    <section>
      <h1>Meus ingressos</h1>
      <p className="muted">Você ainda não tem ingressos.</p>
    </section>
  );
}
