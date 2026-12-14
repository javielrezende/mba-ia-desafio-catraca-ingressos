/** Fuso do app: toda data digitada ou exibida é interpretada em America/Sao_Paulo. */
export const APP_TIME_ZONE = "America/Sao_Paulo";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function zonedParts(date: Date): Parts {
  const out: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return {
    year: out.year!,
    month: out.month!,
    day: out.day!,
    hour: out.hour! % 24,
    minute: out.minute!,
    second: out.second!,
  };
}

/** Diferença (ms) entre o relógio de parede no fuso do app e o UTC, no instante dado. */
function offsetMs(date: Date): number {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Interpreta o valor de um `datetime-local` (`"2027-01-15T20:00"`) no fuso do app.
 * Devolve `null` se o texto não for uma data e hora válida.
 */
export function parseLocalDateTime(raw: string): Date | null {
  const m = LOCAL_RE.exec(raw.trim());
  if (!m) return null;
  const [year, month, day, hour, minute, second] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "0"].map(Number) as [
    number, number, number, number, number, number,
  ];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(wallAsUtc);
  if (check.getUTCDate() !== day || check.getUTCMonth() !== month - 1) return null;
  // Duas passadas resolvem a troca de offset (o fuso não tem horário de verão hoje, mas já teve).
  let guess = wallAsUtc - offsetMs(new Date(wallAsUtc));
  guess = wallAsUtc - offsetMs(new Date(guess));
  return new Date(guess);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** `Date` → `"15/01/2027 20:00"` no fuso do app. */
export function formatDateTime(date: Date): string {
  const p = zonedParts(date);
  return `${pad(p.day)}/${pad(p.month)}/${p.year} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** `Date` → valor do campo `datetime-local` (`"2027-01-15T20:00"`) no fuso do app. */
export function toLocalInputValue(date: Date): string {
  const p = zonedParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * Instante "daqui a `days` dias, às `hour`:`minute`" no fuso do app, a partir de `now`.
 * Usado pela seed para os eventos de exemplo.
 */
export function daysFromNowAt(days: number, hour: number, minute = 0, now: Date = new Date()): Date {
  const p = zonedParts(now);
  const target = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  const value = `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(target.getUTCDate())}T${pad(hour)}:${pad(minute)}`;
  return parseLocalDateTime(value)!;
}

/**
 * `Date` → ISO 8601 com segundos e o offset do fuso do app (`"2026-12-05T21:00:00-03:00"`),
 * no formato do exemplo do contrato fixo da API de parceiros.
 */
export function formatIsoOffset(date: Date): string {
  const p = zonedParts(date);
  const offsetMinutes = Math.round(offsetMs(date) / 60_000);
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
