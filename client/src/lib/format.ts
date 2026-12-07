// All money on screen goes through money(), so the currency can be changed
// in one place (later from the Settings page).
export const CURRENCY = 'USD';

export function money(n: number, digits = 0) {
  return (n ?? 0).toLocaleString(undefined, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
