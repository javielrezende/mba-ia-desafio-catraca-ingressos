import { requireOrganizer } from "@/server/auth/session";

// Defesa em profundidade: o proxy já barra visitante e participante.
export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  await requireOrganizer();
  return <>{children}</>;
}
