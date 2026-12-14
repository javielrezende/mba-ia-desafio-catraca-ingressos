"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TICKET_MESSAGES } from "@/lib/validation";
import { getCurrentUser } from "@/server/auth/session";
import { purchaseTicket } from "./tickets";

export type PurchaseState = {
  values: { cardNumber: string };
  fieldErrors?: { cardNumber?: string };
  formError?: string;
  soldOut?: boolean;
};

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/**
 * Compra pela vitrine (BR-03–BR-08): exige participante logado, chama o serviço com o canal
 * `storefront` e traduz cada recusa na mensagem da spec. Sucesso → "Meus ingressos".
 */
export async function purchaseTicketAction(_prev: PurchaseState, formData: FormData): Promise<PurchaseState> {
  const eventId = field(formData, "eventId").slice(0, 100);
  const cardNumber = field(formData, "cardNumber");
  const values = { cardNumber };

  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(`/eventos/${eventId}`)}`);
  if (user.role !== "participant") return { values, formError: TICKET_MESSAGES.participantsOnly };

  let result: Awaited<ReturnType<typeof purchaseTicket>>;
  try {
    result = await purchaseTicket({
      eventId,
      channel: "storefront",
      buyerUserId: user.id,
      buyerEmail: user.email,
      cardNumber,
    });
  } catch (error) {
    console.error("[purchase] erro ao concluir a compra:", error);
    return { values, formError: TICKET_MESSAGES.genericError };
  }

  if (result.ok) redirect(`/meus-ingressos?compra=${encodeURIComponent(result.ticket.id)}`);

  switch (result.reason) {
    case "invalid_card":
      return { values, fieldErrors: { cardNumber: TICKET_MESSAGES.cardInvalid } };
    case "event_not_available":
      return { values, formError: TICKET_MESSAGES.notOnSale };
    case "sold_out":
      // A página do evento passa a mostrar 0 vagas e "Ingressos esgotados" no lugar do botão.
      revalidatePath(`/eventos/${eventId}`);
      return { values, formError: TICKET_MESSAGES.soldOut, soldOut: true };
  }
}
