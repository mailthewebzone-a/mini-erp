// All money and dates on screen go through these helpers.
// The currency comes from the company Settings (set by SettingsProvider).
let currency = 'PKR';

export function setCurrency(code: string) {
  currency = code || 'PKR';
}

export function money(n: number | undefined, digits = 0) {
  try {
    return (n ?? 0).toLocaleString('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  } catch {
    return `${currency} ${(n ?? 0).toLocaleString()}`;
  }
}

export function fmtDate(d?: string | Date | null) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(d?: string | Date | null) {
  if (!d) return '';
  return new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// yyyy-mm-dd for <input type="date">
export function toInputDate(d?: string | Date | null) {
  const date = d ? new Date(d) : new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function daysOverdue(dueDate: string) {
  return Math.floor((Date.now() - new Date(dueDate).getTime()) / 86_400_000);
}
