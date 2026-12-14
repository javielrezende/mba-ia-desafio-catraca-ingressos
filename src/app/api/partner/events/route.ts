// GET /api/partner/events — eventos à venda (F04, BR-02). A chave é verificada antes, no `src/proxy.ts`.
import { partnerJson, withPartnerErrors } from "@/server/partner/http";
import { listPartnerEvents } from "@/server/partner/partner-api";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return withPartnerErrors(async () => partnerJson(await listPartnerEvents()));
}
