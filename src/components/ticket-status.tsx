import type { TicketStatus as Status } from "@/db/schema";

/** Rótulos de status do ingresso, copiados do brief (BR-12). */
export const TICKET_STATUS_LABELS: Record<Status, string> = {
  pending: "pendente",
  confirmed: "confirmado",
  declined: "recusado",
  cancelled: "cancelado",
  refunded: "estornado",
};

export function TicketStatus({ status }: { status: Status }) {
  return <span className={`status status--ticket-${status}`}>{TICKET_STATUS_LABELS[status]}</span>;
}
