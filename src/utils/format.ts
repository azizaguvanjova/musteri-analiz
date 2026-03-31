export function formatCurrencyTRY(amount: number) {
  const n = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 }).format(n);
}

export function formatNumber(amount: number) {
  const n = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n);
}

