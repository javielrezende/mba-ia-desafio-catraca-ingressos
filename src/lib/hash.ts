import { createHash } from "node:crypto";

/** SHA-256 em hexadecimal (64 caracteres). */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
