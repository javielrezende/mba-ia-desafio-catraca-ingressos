import { z } from "zod";
import { parseLocalDateTime } from "./datetime";
import { MAX_PRICE_CENTS, parseBRLToCents } from "./money";

export const MESSAGES = {
  nameRequired: "Informe seu nome.",
  nameTooLong: "O nome pode ter no máximo 100 caracteres.",
  emailInvalid: "Informe um e-mail válido.",
  emailInUse: "Este e-mail já está em uso.",
  passwordTooShort: "A senha precisa ter pelo menos 8 caracteres.",
  passwordTooLong: "A senha pode ter no máximo 72 caracteres.",
  invalidCredentials: "E-mail ou senha inválidos.",
  organizerOnly: "Acesso restrito a organizadores.",
} as const;

/** Normaliza o e-mail: trim + minúsculas. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.email({ message: MESSAGES.emailInvalid }).max(254, { message: MESSAGES.emailInvalid }));

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: MESSAGES.nameRequired })
    .max(100, { message: MESSAGES.nameTooLong }),
  email: emailSchema,
  password: z
    .string()
    .min(8, { message: MESSAGES.passwordTooShort })
    .max(72, { message: MESSAGES.passwordTooLong }),
});

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().transform(normalizeEmail),
  password: z.string(),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const EVENT_MESSAGES = {
  nameRequired: "Informe o nome do evento.",
  nameTooLong: "O nome pode ter no máximo 120 caracteres.",
  startsAtRequired: "Informe a data e hora de início.",
  startsAtPast: "A data de início precisa estar no futuro.",
  venueRequired: "Informe o local do evento.",
  venueTooLong: "O local pode ter no máximo 200 caracteres.",
  capacityInvalid: "A lotação precisa ser um número inteiro de pelo menos 1.",
  capacityTooHigh: "A lotação pode ser de no máximo 100.000.",
  priceRequired: "Informe o preço do evento.",
  priceInvalid: "Informe um preço válido em reais.",
  priceZero: "O preço precisa ser maior que zero.",
  priceTooHigh: "O preço pode ser de no máximo R$ 1.000.000,00.",
  capacityBelowReserved: "A lotação não pode ficar menor que as vagas já ocupadas.",
  cancelled: "Este evento foi cancelado e não pode ser alterado.",
  publishOnlyDraft: "Só eventos em rascunho podem ser publicados.",
  cancelOnlyPublished: "Só eventos publicados podem ser cancelados.",
  notFound: "Evento não encontrado.",
  saved: "Alterações salvas.",
  genericError: "Não foi possível salvar. Tente de novo.",
} as const;

export const MAX_CAPACITY = 100_000;

export type EventInput = {
  name: string;
  startsAt: Date;
  venue: string;
  capacity: number;
  priceCents: number;
};

export type EventField = "name" | "startsAt" | "venue" | "capacity" | "price";

/**
 * Schema da entrada do evento (criar e editar). Recebe o instante atual por parâmetro para que a
 * regra "no futuro" seja testável. Os campos chegam como texto do formulário.
 */
export function eventInputSchema(now: Date = new Date()) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, { message: EVENT_MESSAGES.nameRequired })
        .max(120, { message: EVENT_MESSAGES.nameTooLong }),
      startsAt: z.string().transform((raw, ctx) => {
        if (raw.trim() === "") {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.startsAtRequired });
          return z.NEVER;
        }
        const date = parseLocalDateTime(raw);
        if (!date) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.startsAtRequired });
          return z.NEVER;
        }
        if (date.getTime() <= now.getTime()) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.startsAtPast });
          return z.NEVER;
        }
        return date;
      }),
      venue: z
        .string()
        .trim()
        .min(1, { message: EVENT_MESSAGES.venueRequired })
        .max(200, { message: EVENT_MESSAGES.venueTooLong }),
      capacity: z.string().transform((raw, ctx) => {
        const value = raw.trim();
        if (!/^\d+$/.test(value) || Number(value) < 1) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.capacityInvalid });
          return z.NEVER;
        }
        const n = Number(value);
        if (n > MAX_CAPACITY) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.capacityTooHigh });
          return z.NEVER;
        }
        return n;
      }),
      price: z.string().transform((raw, ctx) => {
        if (raw.trim() === "") {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.priceRequired });
          return z.NEVER;
        }
        const cents = parseBRLToCents(raw);
        if (cents === null) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.priceInvalid });
          return z.NEVER;
        }
        if (cents <= 0) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.priceZero });
          return z.NEVER;
        }
        if (cents > MAX_PRICE_CENTS) {
          ctx.addIssue({ code: "custom", message: EVENT_MESSAGES.priceTooHigh });
          return z.NEVER;
        }
        return cents;
      }),
    })
    .transform(
      (v): EventInput => ({
        name: v.name,
        startsAt: v.startsAt,
        venue: v.venue,
        capacity: v.capacity,
        priceCents: v.price,
      }),
    );
}

export type EventRawInput = Record<EventField, string>;
export type EventFieldErrors = Partial<Record<EventField, string>>;

/** Valida a entrada crua do formulário; devolve o evento ou a primeira mensagem de cada campo. */
export function parseEventInput(
  raw: EventRawInput,
  now: Date = new Date(),
): { ok: true; data: EventInput } | { ok: false; errors: EventFieldErrors } {
  const parsed = eventInputSchema(now).safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: EventFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as EventField | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

export const TICKET_MESSAGES = {
  cardInvalid: "Informe um número de cartão com 16 dígitos.",
  soldOut: "Ingressos esgotados",
  notOnSale: "Este evento não está mais à venda.",
  participantsOnly: "Compras são feitas por contas de participante.",
  purchased: "Compra registrada. Recarregue a página para ver o status do pagamento.",
  genericError: "Não foi possível concluir a compra. Tente de novo.",
  eventNotFound: "Evento não encontrado.",
  noEventsOnSale: "Nenhum evento à venda no momento.",
  noTickets: "Você ainda não tem ingressos.",
} as const;

/**
 * Valida o número do cartão (A-06): espaços são removidos e o resto precisa ter exatamente 16
 * dígitos. Só o final (4 últimos dígitos) é usado adiante.
 */
export function parseCardNumber(
  raw: unknown,
): { ok: true; digits: string; last4: string } | { ok: false; error: string } {
  if (typeof raw !== "string") return { ok: false, error: TICKET_MESSAGES.cardInvalid };
  const digits = raw.replace(/ /g, "");
  if (!/^\d{16}$/.test(digits)) return { ok: false, error: TICKET_MESSAGES.cardInvalid };
  return { ok: true, digits, last4: digits.slice(12) };
}

/**
 * Mensagens do check-in (F05). As cinco de R10 são copiadas byte a byte do brief; `codeRequired`
 * é o pedido de código vazio (fora da lista de R10).
 */
export const CHECKIN_MESSAGES = {
  invalidTicket: "Ingresso inválido para este evento",
  eventCancelled: "Evento cancelado",
  notConfirmed: "Ingresso não confirmado",
  alreadyUsed: "Ingresso já utilizado",
  admitted: "Entrada liberada",
  codeRequired: "Informe o código do ingresso.",
} as const;

/** Tamanho máximo aceito na entrada do código; acima disso o código é tratado como inexistente. */
export const MAX_TICKET_CODE_INPUT = 64;

/** Normaliza o código digitado na portaria: trim + maiúsculas. Vazio → pedido de código. */
export function normalizeTicketCode(
  raw: unknown,
): { ok: true; code: string } | { ok: false; error: string } {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (code === "") return { ok: false, error: CHECKIN_MESSAGES.codeRequired };
  return { ok: true, code };
}

/**
 * Corpo da compra pela API de parceiros (BR-05 da F04): `buyerEmail` string que, após trim e
 * minúsculas, é um e-mail válido de até 254 caracteres; `cardNumber` string com exatamente 16
 * dígitos (sem espaços). Campos extras são ignorados.
 */
export const partnerPurchaseSchema = z.object({
  buyerEmail: emailSchema,
  cardNumber: z.string().regex(/^\d{16}$/),
});

export function parsePartnerPurchase(
  raw: unknown,
): { ok: true; buyerEmail: string; cardNumber: string } | { ok: false } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false };
  const parsed = partnerPurchaseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false };
  return { ok: true, buyerEmail: parsed.data.buyerEmail, cardNumber: parsed.data.cardNumber };
}
