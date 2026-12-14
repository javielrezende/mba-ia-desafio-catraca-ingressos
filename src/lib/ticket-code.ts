import { randomInt } from "node:crypto";

/** Alfabeto do código do ingresso: 32 símbolos, sem `0`, `O`, `1` e `I` (fácil de ditar). */
export const TICKET_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const TICKET_CODE_LENGTH = 8;

/** Gera um código de 8 caracteres do alfabeto (40 bits). */
export function newTicketCode(): string {
  let out = "";
  for (let i = 0; i < TICKET_CODE_LENGTH; i++) {
    out += TICKET_CODE_ALPHABET[randomInt(TICKET_CODE_ALPHABET.length)];
  }
  return out;
}
