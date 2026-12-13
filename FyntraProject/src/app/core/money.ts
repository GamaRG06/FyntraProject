export const MAX_AMOUNT_CENTS = 99999999999;
/** Convert decimal input to integer cents without multiplication by a float. */
export function toCents(value: number | string | null): number | null {
  if (value === null) return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_AMOUNT_CENTS ? cents : null;
}
