"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizer } from "@/server/auth/session";
import { EVENT_MESSAGES, normalizeTicketCode } from "@/lib/validation";
import { CHECKIN_OUTCOME_MESSAGE, checkInTicket, type CheckInOutcome } from "./checkin";

export type CheckInFormState = {
  /** Resultado de R10 exibido em destaque. */
  result?: { outcome: CheckInOutcome; message: string; code: string };
  /** Pedido de código vazio, exibido no campo. */
  fieldError?: string;
  /** Recusa do formulário inteiro (evento inexistente ou de outro organizador). */
  formError?: string;
  /** Muda a cada envio: o formulário limpa e foca o campo. */
  submittedAt?: number;
};

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Check-in na página de gestão (BR-08): só o organizador dono registra. */
export async function checkInAction(_prev: CheckInFormState, formData: FormData): Promise<CheckInFormState> {
  const eventId = field(formData, "eventId");
  const managePath = `/organizador/eventos/${encodeURIComponent(eventId)}`;
  const organizer = await requireOrganizer(managePath);
  const submittedAt = Date.now();

  const normalized = normalizeTicketCode(field(formData, "code"));
  if (!normalized.ok) return { fieldError: normalized.error, submittedAt };

  const result = await checkInTicket({ organizerId: organizer.id, eventId, code: normalized.code });
  if (!result.ok) return { formError: EVENT_MESSAGES.notFound, submittedAt };

  if (result.outcome === "admitted") revalidatePath(managePath);
  return {
    result: { outcome: result.outcome, message: CHECKIN_OUTCOME_MESSAGE[result.outcome], code: normalized.code },
    submittedAt,
  };
}
