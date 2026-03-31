import { isValid, parse } from 'date-fns';

export function stripDiacritics(input: string) {
  // Helps match Turkish headers like "Müşteri ID" even if users export with accents.
  return input.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function normalizeHeader(header: unknown): string {
  if (header == null) return '';
  return stripDiacritics(String(header)).trim().toLowerCase();
}

export function parseAmount(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== 'string') return null;

  const cleaned = value
    .trim()
    .replace(/\s/g, '')
    // Remove currency symbols and non-numeric separators.
    .replace(/[^\d,.-]/g, '')
    // Convert "1.234,56" -> "1234.56" (common TR format)
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');

  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseExcelDate(value: unknown): Date | null {
  if (value == null) return null;

  if (value instanceof Date) {
    return isValid(value) ? value : null;
  }

  if (typeof value === 'number') {
    // Excel dates are usually days since 1899-12-30 (depending on mode).
    // We'll use SheetJS' parse_date_code logic by approximating in worker instead.
    // For safety, attempt JS Date first (MS Excel serial seconds vary).
    const ms = Math.round((value - 25569) * 86400 * 1000); // 1970-01-01 baseline
    const d = new Date(ms);
    return isValid(d) ? d : null;
  }

  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;

  // Try common Turkish/ISO formats.
  const candidates = [
    'dd/MM/yyyy',
    'd/M/yyyy',
    'dd.MM.yyyy',
    'd.M.yyyy',
    'yyyy-MM-dd',
    'dd-MM-yyyy',
    'd-M-yyyy',
    'MM/dd/yyyy',
    'M/d/yyyy',
  ] as const;

  for (const fmt of candidates) {
    const d = parse(s, fmt, new Date());
    if (isValid(d)) return d;
  }

  // Fallback: allow ISO-like strings
  const d = new Date(s);
  return isValid(d) ? d : null;
}

export function toISODateOnly(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function diffDays(a: Date, b: Date) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

