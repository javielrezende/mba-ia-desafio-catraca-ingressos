import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { partnerKeys } from "@/db/schema";
import { sha256Hex } from "@/lib/hash";

/** Valida uma chave de parceiro comparando o SHA-256 com as chaves cadastradas. */
export async function isValidPartnerKey(raw: string | null | undefined): Promise<boolean> {
  const key = raw?.trim();
  if (!key || key.length > 512) return false;
  const [row] = await getDb()
    .select({ id: partnerKeys.id })
    .from(partnerKeys)
    .where(eq(partnerKeys.keyHash, sha256Hex(key)))
    .limit(1);
  return Boolean(row);
}
