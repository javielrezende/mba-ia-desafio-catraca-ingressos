import { randomBytes } from "node:crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567"; // base32 minúsculo (RFC 4648)

/** Gera `<prefixo>_<16 caracteres base32 minúsculos>` (80 bits aleatórios). */
export function newId(prefix: string): string {
  const bytes = randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i++) {
    out += ALPHABET[bytes[i]! & 31];
  }
  return `${prefix}_${out}`;
}
