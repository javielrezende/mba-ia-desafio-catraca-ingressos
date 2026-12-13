/**
 * Aceita apenas caminhos internos para o parâmetro `next` (proteção contra open redirect):
 * precisa começar com `/`, não pode começar com `//` nem conter `\`.
 */
export function safeNext(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  if (!raw.startsWith("/")) return null;
  if (raw.startsWith("//")) return null;
  if (raw.includes("\\")) return null;
  if (/[\u0000-\u001f]/.test(raw)) return null;
  return raw;
}
