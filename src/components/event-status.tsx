import type { EventStatus as Status } from "@/db/schema";

export const STATUS_LABELS: Record<Status, string> = {
  draft: "Rascunho",
  published: "Publicado",
  cancelled: "Cancelado",
};

export function EventStatus({ status }: { status: Status }) {
  return <span className={`status status--${status}`}>{STATUS_LABELS[status]}</span>;
}
