// POST /api/partner/events/{eventId}/purchases — compra pela API (F04, BR-05–BR-07).
// Precedência: chave (401, `src/proxy.ts`) → corpo (422) → evento (404) → vaga (409).
import { partnerError, partnerJson, readJsonBody, withPartnerErrors } from "@/server/partner/http";
import { purchaseForPartner } from "@/server/partner/partner-api";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ eventId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  return withPartnerErrors(async () => {
    const { eventId } = await context.params;
    const body = await readJsonBody(request);
    if (!body.ok) return partnerError("invalid_request");
    const result = await purchaseForPartner(eventId, body.value);
    if (result.status === 202) return partnerJson(result.body, 202);
    return partnerError(result.error, result.status);
  });
}
