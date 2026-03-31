import { normalizeHeader } from './parse';
import type { ColumnMapping } from '../types/worker';

export type EssentialColumnKey = Exclude<keyof ColumnMapping, 'customerName' | 'customerEmail'>;

const ESSENTIAL_KEYS: EssentialColumnKey[] = ['customerId', 'transactionDate', 'packageName', 'amount'];

const PATTERNS: Record<EssentialColumnKey | 'customerName' | 'customerEmail' | 'discountCode', RegExp[]> = {
  customerId: [
    /(müşteri|customer).*?(id|no|kod)\b/i,
    /\b(id|no|kod)\b/i,
    /(musteri|customer)/i,
  ],
  transactionDate: [/((tarih|date).*)/i, /\b(tarih|date)\b/i, /işlem|transaction/i],
  packageName: [
    /((paket|package|plan|tarife|abonelik).*)/i,
    /\b(paket|package|ürün|product|plan|tarife|abonelik)\b/i,
    /(paket|plan|urun|ürün|product).*(adi|adı|name|turu|türü|type)/i,
  ],
  amount: [/((tutar|amount).*)/i, /\b(tutar|amount)\b/i, /tutarı|ödeme|payment|bedel|fiyat|ucret|ücret/i],
  customerName: [/((isim|name|ad).*)/i, /\b(soyad|surname|soyisim|last name)\b/i],
  customerEmail: [/e-?posta/i, /\bmail\b/i, /\bemail\b/i, /eposta/i],
  discountCode: [/indirim.*kod/i, /discount.*code/i, /kupon|coupon/i, /\bkod\b/i],
};

function matchHeaderToKey(header: string, key: keyof typeof PATTERNS) {
  const h = normalizeHeader(header);
  // Guard against mapping price/amount columns as packageName.
  if (key === 'packageName' && /(fiyat|ucret|ücret|tutar|amount|payment|bedel|price)/i.test(h)) {
    return false;
  }
  const patterns = PATTERNS[key];
  return patterns.some((re) => {
    // Try regex against the original string first, then against normalized.
    return re.test(header) || re.test(h);
  });
}

export function detectColumnMapping(headers: string[]) {
  const normalizedHeaders = headers.map((h) => String(h ?? ''));
  const mapping: Partial<ColumnMapping> = {};

  for (const typedKey of Object.keys(PATTERNS) as Array<keyof typeof PATTERNS>) {
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if ((mapping as any)[typedKey] != null) continue;
      if (matchHeaderToKey(normalizedHeaders[i], typedKey)) {
        (mapping as any)[typedKey] = i;
      }
    }
  }

  const missingEssential = ESSENTIAL_KEYS.filter((k) => (mapping as any)[k] == null) as Array<keyof ColumnMapping>;
  return { mapping, missingEssential };
}

