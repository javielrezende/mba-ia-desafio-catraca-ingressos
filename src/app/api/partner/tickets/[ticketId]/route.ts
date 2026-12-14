// GET /api/partner/tickets/{ticketId} — consulta de um ingresso de qualquer canal (F04, BR-11).
import { partnerError, partnerJson, withPartnerErrors } from "@/server/partner/http";
import { getPartnerTicket } from "@/server/partner/partner-api";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ ticketId: string }> };

export async function GET(_request: Request, context: Context): Promise<Response> {
  return withPartnerErrors(async () => {
    const { ticketId } = await context.params;
    const ticket = await getPartnerTicket(ticketId);
    return ticket ? partnerJson(ticket) : partnerError("ticket_not_found");
  });
}
