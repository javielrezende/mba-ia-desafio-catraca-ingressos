/** Limite superior do preço (A-05): R$ 1.000.000,00. */
export const MAX_PRICE_CENTS = 100_000_000;

/**
 * Converte o preço digitado em reais para centavos.
 * Aceita `100`, `100,00`, `100,5`, `1.234,56`, `1234,56` e `100.00`.
 * Devolve `null` quando o texto não é um valor em reais bem formado (mais de 2 casas decimais,
 * agrupamento de milhar errado, letras, vazio). Zero é aceito aqui; quem recusa é a validação.
 */
export function parseBRLToCents(raw: string): number | null {
  const value = raw.trim().replace(/^R\$\s*/i, "");
  if (value === "") return null;

  let intPart: string;
  let decPart = "";

  // Vírgula decimal, com ou sem pontos de milhar: 1.234,56 | 1234,56 | 100,5
  let m = /^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/.exec(value);
  if (m) {
    intPart = m[1]!.replace(/\./g, "");
    decPart = m[2]!;
  } else if ((m = /^(\d+)\.(\d{1,2})$/.exec(value))) {
    // Ponto decimal: 100.00 | 100.5
    intPart = m[1]!;
    decPart = m[2]!;
  } else if ((m = /^(\d{1,3}(?:\.\d{3})+)$/.exec(value))) {
    // Só milhares com ponto: 1.234 (três dígitos depois do ponto = milhar)
    intPart = m[1]!.replace(/\./g, "");
  } else if (/^\d+$/.test(value)) {
    intPart = value;
  } else {
    return null;
  }

  if (intPart.length > 12) return null;
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `10000` → `"R$ 100,00"`, com espaço comum (o `Intl` usa U+00A0, que é trocado). */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100).replace(/[  ]/g, " ");
}

/** Valor do campo de preço no formulário de edição: `10000` → `"100,00"`. */
export function centsToInputValue(cents: number): string {
  const reais = Math.trunc(cents / 100);
  const rest = Math.abs(cents % 100);
  return `${reais},${String(rest).padStart(2, "0")}`;
}
