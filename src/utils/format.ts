export function formatCurrency(value: number, showCents = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(safe);
}

export function formatSignedCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = formatCurrency(Math.abs(safe));
  if (safe < 0) return `-${formatted}`;
  if (safe > 0) return `+${formatted}`;
  return formatted;
}

export function formatPercent(decimalRate: number, digits = 1): string {
  const safe = Number.isFinite(decimalRate) ? decimalRate : 0;
  return `${(safe * 100).toFixed(digits)}%`;
}

export function parseCurrencyInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  // Support parentheses as negative e.g. (3,000)
  const isParenNegative = trimmed.startsWith('(') && trimmed.endsWith(')');
  const cleaned = trimmed.replace(/[$,\s()]/g, '');
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return isParenNegative ? -Math.abs(parsed) : parsed;
}

export function roundDollars(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
