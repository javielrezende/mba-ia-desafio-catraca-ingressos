import type { EventStatus } from "@/db/schema";

/**
 * Vagas disponíveis (R05): `capacity - reserved` para evento publicado; zero em qualquer outro
 * estado. `reserved` é o contador de ingressos pendentes + confirmados.
 */
export function availableSeats(event: { status: EventStatus; capacity: number; reserved: number }): number {
  if (event.status !== "published") return 0;
  return Math.max(0, event.capacity - event.reserved);
}

/** `1` → "1 vaga disponível"; demais → "N vagas disponíveis". */
export function seatsLabel(n: number): string {
  return n === 1 ? "1 vaga disponível" : `${n} vagas disponíveis`;
}
