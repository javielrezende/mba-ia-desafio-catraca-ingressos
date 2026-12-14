import type { GatewayOutcome } from "@/db/schema";

/**
 * Gateway de pagamento simulado (BR-09). O resultado depende do final (4 últimos dígitos) do
 * cartão; o atraso é sorteado numa janela que fica dentro da do brief, com folga para o polling
 * do worker e a recarga da página (decisão "Janelas de atraso"). Nenhuma chave é usada.
 */
export const FAST_DELAY_MS = { min: 2000, max: 4500 } as const;
export const SLOW_DELAY_MS = { min: 30000, max: 39500 } as const;

const RULES: Record<string, { outcome: GatewayOutcome; window: { min: number; max: number } }> = {
  "0001": { outcome: "approve", window: FAST_DELAY_MS },
  "0002": { outcome: "decline", window: FAST_DELAY_MS },
  "0003": { outcome: "approve", window: SLOW_DELAY_MS },
  "0004": { outcome: "decline", window: SLOW_DELAY_MS },
};

const DEFAULT_RULE = { outcome: "decline" as GatewayOutcome, window: FAST_DELAY_MS };

export type PaymentDecision = { outcome: GatewayOutcome; delayMs: number };

/** Decide o resultado e o atraso (antes da escala) a partir do final do cartão. */
export function decidePayment(last4: string, rng: () => number = Math.random): PaymentDecision {
  const rule = RULES[last4] ?? DEFAULT_RULE;
  const { min, max } = rule.window;
  const r = Math.min(Math.max(rng(), 0), 1);
  return { outcome: rule.outcome, delayMs: Math.round(min + r * (max - min)) };
}

/**
 * Fator de escala do atraso (`GATEWAY_DELAY_SCALE`). Padrão 1 (tempos do brief); valor ausente,
 * não numérico ou ≤ 0 vira 1. Só os testes automatizados o reduzem.
 */
export function delayScale(raw: string | undefined = process.env.GATEWAY_DELAY_SCALE): number {
  if (raw === undefined || raw.trim() === "") return 1;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 1;
  return value;
}
