/// <reference lib="webworker" />
import * as XLSX from 'xlsx';
import { groupBy } from 'lodash';
import type { AnalysisResult, CustomerMetrics, RiskStatus, LoyaltyStatus, TrendDirection, TrendLabel } from '../types/analysis';
import type { ColumnMapping, StoredTransaction, WorkerRequest, WorkerResponse } from '../types/worker';
import { detectColumnMapping } from '../utils/columnDetection';
import { parseAmount, parseExcelDate } from '../utils/parse';

type ParsedSheet = {
  headers: string[];
  rows: any[][];
};

let cached: ParsedSheet | null = null;
let lastWarnings: string[] = [];

function buildError(message: string, details?: string): WorkerResponse {
  return { kind: 'error', message, details };
}

function parseExcelSerialDateStrict(x: unknown): Date | null {
  if (typeof x !== 'number') return null;
  const num = Number(x);
  if (!Number.isFinite(num)) return null;
  try {
    const dc = XLSX.SSF.parse_date_code(num);
    if (!dc || typeof dc.y !== 'number' || typeof dc.m !== 'number' || typeof dc.d !== 'number') return null;
    // Use local date to avoid shifting when displaying; month is 1-based.
    const d = new Date(dc.y, dc.m - 1, dc.d);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function parseDateAny(x: unknown): Date | null {
  const strict = parseExcelSerialDateStrict(x);
  if (strict) return strict;
  return parseExcelDate(x);
}

function diffDays(a: Date, b: Date) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

function loyaltyFromTotalOrders(totalOrders: number): LoyaltyStatus {
  if (totalOrders <= 1) return 'Tek Seferlik';
  if (totalOrders === 2) return 'Dönen';
  if (totalOrders >= 3 && totalOrders <= 4) return 'Sadık';
  if (totalOrders >= 5 && totalOrders <= 9) return 'Çok Sadık';
  return 'Süper Sadık';
}

function normalizeForMatch(input: string) {
  return input
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isFreeTrialPackage(packageName: string) {
  const p = normalizeForMatch(packageName);
  return p.includes('ucretsiz deneme') || p.includes('7 gun');
}

function packagePeriodDays(packageName: string) {
  const p = normalizeForMatch(packageName);
  if (isFreeTrialPackage(packageName)) return 7;
  if (p.includes('haftalik') || p.includes('weekly') || p.includes('week') || p.includes('1 hafta') || p.includes('7 gun')) return 7;
  if (p.includes('yillik') || p.includes('annual') || p.includes('year')) return 365;
  if (p.includes('yari yillik') || p.includes('6 ay')) return 180;
  if (p.includes('ceyreklik') || p.includes('3 ay')) return 90;
  return 30;
}

function packagePeriodLabel(packageName: string) {
  const days = packagePeriodDays(packageName);
  if (days <= 10) return 'Haftalık' as const;
  if (days >= 360) return 'Yıllık' as const;
  if (days >= 170) return '6 Aylık' as const;
  if (days >= 80) return '3 Aylık' as const;
  return 'Aylık' as const;
}

function cleanPackageName(raw: string) {
  return raw
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:tl|try|₺)\b/gi, '')
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*(?:tl|try|₺)\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[-–|]\s*$/g, '')
    .trim();
}

function subscriptionTypeFromPackageName(packageName: string) {
  const p = normalizeForMatch(packageName);
  if (p.includes('pro plus') || p.includes('pro+')) return 'Pro Plus';
  if (p.includes('premium')) return 'Premium';
  if (p.includes('pro')) return 'Pro';
  if (p.includes('basic') || p.includes('standart') || p.includes('standard')) return 'Basic';
  if (p.includes('ucretsiz deneme') || p.includes('trial')) return 'Ücretsiz Deneme';
  return cleanPackageName(packageName);
}

function isYearlyPackage(packageName: string) {
  const p = normalizeForMatch(packageName);
  return p.includes('yillik') || p.includes('annual') || p.includes('year');
}

function packageRiskBucket(packageName: string): 'Aylık' | 'Yıllık' {
  return isYearlyPackage(packageName) ? 'Yıllık' : 'Aylık';
}

function riskFromPackageEnd(daysUntilEnd: number, packageName: string): RiskStatus {
  const daysSinceEnd = -daysUntilEnd;
  if (daysSinceEnd > 30) return 'Kaybolmuş';
  if (daysSinceEnd > 15) return 'Yüksek Risk';
  if (isYearlyPackage(packageName)) {
    if (daysUntilEnd >= 0 && daysUntilEnd <= 60) return 'Orta Risk';
    if (daysUntilEnd > 60) return 'Düşük Risk';
    return 'Orta Risk';
  }
  if (daysUntilEnd >= 0 && daysUntilEnd <= 7) return 'Orta Risk';
  if (daysUntilEnd > 7) return 'Düşük Risk';
  return 'Orta Risk';
}

function trendFromTransactions(sortedTx: { date: Date; amount: number }[]) {
  const n = sortedTx.length;
  const split = Math.floor(n / 2);
  const first = sortedTx.slice(0, split);
  const second = sortedTx.slice(split);
  const sum1 = first.reduce((acc, t) => acc + t.amount, 0);
  const sum2 = second.reduce((acc, t) => acc + t.amount, 0);

  let pctChange = 0;
  if (sum1 === 0) {
    pctChange = sum2 === 0 ? 0 : 100;
  } else {
    pctChange = ((sum2 - sum1) / Math.abs(sum1)) * 100;
  }

  const direction: TrendDirection = pctChange > 5 ? 'up' : pctChange < -5 ? 'down' : 'flat';
  const label: TrendLabel = direction === 'up' ? 'Artış' : direction === 'down' ? 'Azalış' : 'Dengeli';
  return {
    direction,
    label,
    pctChange,
  };
}

function safeString(x: unknown) {
  if (x == null) return '';
  return String(x).trim();
}

function pickEmail(rawEmail: unknown, rawCustomerId: unknown) {
  const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const fromEmail = safeString(rawEmail);
  if (emailRegex.test(fromEmail)) return fromEmail.toLowerCase();
  const fromId = safeString(rawCustomerId);
  if (emailRegex.test(fromId)) return fromId.toLowerCase();
  return fromId.toLowerCase();
}

function extractDiscountCode(packageName: string): string | undefined {
  const m = packageName.match(/(?:indirim\s*kodu|kod|coupon)\s*[:=-]?\s*([A-Z0-9_-]{3,})/i);
  return m?.[1];
}

function normalizeStoredTransactions(persisted: StoredTransaction[] | undefined): Array<{
  customerId: string;
  customerEmail: string;
  customerName?: string;
  packageName: string;
  date: Date;
  amount: number;
  discountCode?: string;
}> {
  if (!persisted?.length) return [];
  const normalized: Array<{
    customerId: string;
    customerEmail: string;
    customerName?: string;
    packageName: string;
    date: Date;
    amount: number;
    discountCode?: string;
  }> = [];
  for (const tx of persisted) {
    const customerId = safeString(tx.customerId);
    const customerEmail = safeString(tx.customerEmail) || customerId.toLowerCase();
    const packageName = cleanPackageName(safeString(tx.packageName));
    const amount = Number(tx.amount);
    const date = new Date(tx.dateISO);
    if (!customerId || !customerEmail || !packageName || !Number.isFinite(amount) || Number.isNaN(date.getTime())) continue;
    const customerName = safeString(tx.customerName) || undefined;
    const discountCode = safeString(tx.discountCode) || extractDiscountCode(packageName);
    normalized.push({ customerId, customerEmail, customerName, packageName, date, amount, discountCode: discountCode || undefined });
  }
  return normalized;
}

function dedupeTransactions(incoming: Array<{
  customerId: string;
  customerEmail: string;
  customerName?: string;
  packageName: string;
  date: Date;
  amount: number;
  discountCode?: string;
}>) {
  const seen = new Set<string>();
  const unique: Array<{
    customerId: string;
    customerEmail: string;
    customerName?: string;
    packageName: string;
    date: Date;
    amount: number;
    discountCode?: string;
  }> = [];
  for (const tx of incoming) {
    const key = `${tx.customerEmail}|${tx.customerId}|${tx.customerName ?? ''}|${tx.packageName}|${tx.date.toISOString()}|${tx.amount}|${tx.discountCode ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(tx);
  }
  return unique;
}

function toStoredTransactions(
  txs: Array<{
    customerId: string;
    customerEmail: string;
    customerName?: string;
    packageName: string;
    date: Date;
    amount: number;
    discountCode?: string;
  }>
): StoredTransaction[] {
  return txs.map((tx) => ({
    customerId: tx.customerId,
    customerEmail: tx.customerEmail,
    customerName: tx.customerName,
    packageName: tx.packageName,
    dateISO: tx.date.toISOString(),
    amount: tx.amount,
    discountCode: tx.discountCode,
  }));
}

function computeAnalysis(
  mapping: ColumnMapping,
  asOfISO: string,
  persisted: StoredTransaction[] | undefined
): { analysis: AnalysisResult; persistedTransactions: StoredTransaction[] } {
  if (!cached) throw new Error('No cached sheet. Run detect first.');

  const asOf = new Date(asOfISO);
  if (Number.isNaN(asOf.getTime())) throw new Error('Invalid asOfISO date.');

  type Tx = {
    customerId: string;
    customerEmail: string;
    customerName?: string;
    packageName: string;
    date: Date;
    amount: number;
    discountCode?: string;
  };

  const transactions: Tx[] = normalizeStoredTransactions(persisted);

  lastWarnings = [];

  for (let r = 1; r < cached.rows.length; r++) {
    const row = cached.rows[r];
    if (!row) continue;

    const rawCustomerId = row[mapping.customerId];
    const rawPackage = row[mapping.packageName];
    const rawAmount = row[mapping.amount];
    const rawDate = row[mapping.transactionDate];
    if (rawCustomerId == null && rawPackage == null && rawAmount == null && rawDate == null) continue;

    const customerId = safeString(rawCustomerId);
    const packageName = cleanPackageName(safeString(rawPackage));
    const amount = parseAmount(rawAmount);
    const date = parseDateAny(rawDate);

    if (!customerId || !packageName || amount == null || date == null) {
      // Keep it lightweight: only warn on first few invalids.
      if (lastWarnings.length < 20) {
        lastWarnings.push(
          `Geçersiz satır atlandı (r=${r + 1}): müşteri="${customerId}", paket="${packageName}", tutar="${String(
            rawAmount
          )}", tarih="${String(rawDate)}".`
        );
      }
      continue;
    }

    const customerName =
      mapping.customerName != null ? safeString(row[mapping.customerName]) || undefined : undefined;
    const customerEmail =
      mapping.customerEmail != null ? pickEmail(row[mapping.customerEmail], rawCustomerId) : pickEmail(null, rawCustomerId);
    const discountCode =
      (mapping.discountCode != null ? safeString(row[mapping.discountCode]) : '') || extractDiscountCode(packageName);

    transactions.push({ customerId, customerEmail, customerName, packageName, date, amount, discountCode });
  }

  const customers: CustomerMetrics[] = [];
  const allTransactions = dedupeTransactions(transactions);

  const grouped = groupBy(allTransactions, (t: Tx) => t.customerEmail) as Record<string, Tx[]>;
  const customerRiskBucket = new Map<string, 'Aylık' | 'Yıllık'>();
  for (const [customerEmail, bucketTx] of Object.entries(grouped) as Array<[string, Tx[]]>) {
    const sorted = (bucketTx ?? [])
      .slice()
      .sort((a, b) => a.date.getTime() - b.date.getTime());
    const customerName = sorted.find((t) => t.customerName)?.customerName;
    const customerId = sorted.find((t) => t.customerId)?.customerId ?? customerEmail;
    const totalOrders = sorted.length;
    const totalSpent = sorted.reduce((acc, t) => acc + t.amount, 0);
    const avgSpent = totalOrders > 0 ? totalSpent / totalOrders : 0;

    // Preferred packages: max quantity, tie by revenue.
    const packageStats = new Map<string, { quantity: number; revenue: number }>();
    for (const t of sorted) {
      const subscriptionType = subscriptionTypeFromPackageName(t.packageName);
      const stat = packageStats.get(subscriptionType) ?? { quantity: 0, revenue: 0 };
      stat.quantity += 1;
      stat.revenue += t.amount;
      packageStats.set(subscriptionType, stat);
    }

    const preferredPackages = Array.from(packageStats.entries())
      .map(([packageName, stat]) => ({
        packageName,
        quantity: stat.quantity,
        revenue: stat.revenue,
      }))
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 3);
    let favoritePackage = '';
    let bestQty = -1;
    let bestRevenue = -Infinity;
    for (const [pkg, stat] of packageStats.entries()) {
      if (stat.quantity > bestQty || (stat.quantity === bestQty && stat.revenue > bestRevenue)) {
        bestQty = stat.quantity;
        bestRevenue = stat.revenue;
        favoritePackage = pkg;
      }
    }

    const trend = trendFromTransactions(sorted);

    const loyaltyStatus = loyaltyFromTotalOrders(totalOrders);

    const lastTx = sorted[sorted.length - 1];
    const frequency = packagePeriodLabel(lastTx.packageName);
    customerRiskBucket.set(customerEmail, packageRiskBucket(lastTx.packageName));
    const packageDays = packagePeriodDays(lastTx.packageName);
    const packageEnd = new Date(lastTx.date.getTime() + packageDays * 24 * 60 * 60 * 1000);
    const daysUntilEnd = diffDays(asOf, packageEnd);
    const riskStatus = riskFromPackageEnd(daysUntilEnd, lastTx.packageName);

    customers.push({
      customerId,
      customerEmail,
      customerName,
      totalOrders,
      totalSpent,
      avgSpent,
      favoritePackage,
      preferredPackages,
      frequency,
      trend,
      loyaltyStatus,
      riskStatus,
      transactions: sorted
        .slice()
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .map((tx) => ({
          dateISO: tx.date.toISOString(),
          packageName: tx.packageName,
          amount: tx.amount,
          discountCode: tx.discountCode,
        })),
    });
  }

  customers.sort((a, b) => b.totalOrders - a.totalOrders || b.totalSpent - a.totalSpent);

  // Package sales + monthly/yearly revenue + risk distribution.
  const packageAgg = new Map<string, { quantity: number; revenue: number }>();
  const yearlyAgg = new Map<number, number>();
  const monthlyAgg = new Map<string, { year: number; monthIndex: number; revenue: number }>();

  for (const tx of allTransactions) {
    // Paket adlarını fiyat/format farklılıklarından arındırıp sadece tür olarak grupluyoruz.
    // Örn: "Basic - 199 TL" -> "Basic", "Pro Plus (₺...)" -> "Pro Plus".
    const pkg = subscriptionTypeFromPackageName(tx.packageName);
    const stat = packageAgg.get(pkg) ?? { quantity: 0, revenue: 0 };
    stat.quantity += 1;
    stat.revenue += tx.amount;
    packageAgg.set(pkg, stat);

    const year = tx.date.getFullYear();
    yearlyAgg.set(year, (yearlyAgg.get(year) ?? 0) + tx.amount);

    const monthIndex = tx.date.getMonth();
    const yearMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const existing = monthlyAgg.get(yearMonth) ?? {
      year,
      monthIndex,
      revenue: 0,
    };
    existing.revenue += tx.amount;
    monthlyAgg.set(yearMonth, existing);
  }

  const packageSales = Array.from(packageAgg.entries())
    .map(([packageName, stat]) => ({
      packageName,
      quantity: stat.quantity,
      revenue: stat.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const yearlyRevenue = Array.from(yearlyAgg.entries())
    .map(([year, revenue]) => ({ year, revenue }))
    .sort((a, b) => a.year - b.year);

  // Build labels for monthly chart.
  const monthNames = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const monthlyRevenue = Array.from(monthlyAgg.entries())
    .map(([yearMonth, v]) => ({
      yearMonth,
      year: v.year,
      monthLabel: `${monthNames[v.monthIndex]} ${v.year}`,
      revenue: v.revenue,
    }))
    .sort((a, b) => (a.yearMonth < b.yearMonth ? -1 : 1));

  const riskCount = new Map<string, number>();
  const monthlyRiskCount = new Map<string, number>();
  const yearlyRiskCount = new Map<string, number>();
  for (const c of customers) {
    riskCount.set(c.riskStatus, (riskCount.get(c.riskStatus) ?? 0) + 1);
    const bucket = customerRiskBucket.get(c.customerEmail) ?? 'Aylık';
    if (bucket === 'Yıllık') {
      yearlyRiskCount.set(c.riskStatus, (yearlyRiskCount.get(c.riskStatus) ?? 0) + 1);
    } else {
      monthlyRiskCount.set(c.riskStatus, (monthlyRiskCount.get(c.riskStatus) ?? 0) + 1);
    }
  }
  const riskDistribution = (['Düşük Risk', 'Orta Risk', 'Yüksek Risk', 'Kaybolmuş'] as RiskStatus[]).map((label) => ({
    label,
    value: riskCount.get(label) ?? 0,
  }));
  const monthlyRiskDistribution = (['Düşük Risk', 'Orta Risk', 'Yüksek Risk', 'Kaybolmuş'] as RiskStatus[]).map((label) => ({
    label,
    value: monthlyRiskCount.get(label) ?? 0,
  }));
  const yearlyRiskDistribution = (['Düşük Risk', 'Orta Risk', 'Yüksek Risk', 'Kaybolmuş'] as RiskStatus[]).map((label) => ({
    label,
    value: yearlyRiskCount.get(label) ?? 0,
  }));

  const perCustomerSorted = Object.values(grouped).map((bucketTx) =>
    (bucketTx ?? []).slice().sort((a, b) => a.date.getTime() - b.date.getTime())
  );
  const lastPaidPackages = perCustomerSorted
    .map((txs) => txs[txs.length - 1])
    .filter((tx) => tx && !isFreeTrialPackage(tx.packageName));
  const activeSubscriptions = lastPaidPackages.filter((tx) => {
    const end = new Date(tx.date.getTime() + packagePeriodDays(tx.packageName) * 24 * 60 * 60 * 1000);
    return end.getTime() >= asOf.getTime();
  }).length;

  const trialTransactions = allTransactions.filter((tx) => isFreeTrialPackage(tx.packageName));
  const totalFreeTrials = trialTransactions.length;
  const activeFreeTrials = trialTransactions.filter((tx) => {
    const trialEnd = new Date(tx.date.getTime() + 7 * 24 * 60 * 60 * 1000);
    return trialEnd.getTime() >= asOf.getTime();
  }).length;

  let convertedFromTrials = 0;
  let lostFreeTrials = 0;
  for (const txs of perCustomerSorted) {
    const firstTrial = txs.find((tx) => isFreeTrialPackage(tx.packageName));
    if (!firstTrial) continue;
    const trialEnd = new Date(firstTrial.date.getTime() + 7 * 24 * 60 * 60 * 1000);
    const paidAfterTrial = txs.some((tx) => !isFreeTrialPackage(tx.packageName) && tx.date.getTime() > trialEnd.getTime());
    if (paidAfterTrial) {
      convertedFromTrials += 1;
      continue;
    }
    const daysAfterTrialEnd = diffDays(trialEnd, asOf);
    if (daysAfterTrialEnd > 15) lostFreeTrials += 1;
  }

  const totalRevenue = customers.reduce((acc, c) => acc + c.totalSpent, 0);
  const totalOrders = customers.reduce((acc, c) => acc + c.totalOrders, 0);
  const totalCustomers = customers.length;

  const summary = {
    totalCustomers,
    activeSubscriptions,
    totalFreeTrials,
    activeFreeTrials,
    convertedFromTrials,
    lostFreeTrials,
    totalOrders,
    totalRevenue,
    averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
    avgSpentPerCustomer: totalCustomers > 0 ? totalRevenue / totalCustomers : 0,
  };

  const analysis: AnalysisResult = {
    asOfISO,
    summary,
    customers,
    packageSales,
    yearlyRevenue,
    monthlyRevenue,
    riskDistribution,
    monthlyRiskDistribution,
    yearlyRiskDistribution,
  };

  return {
    analysis,
    persistedTransactions: toStoredTransactions(allTransactions),
  };
}

async function handleDetect(req: Extract<WorkerRequest, { kind: 'detect' }>): Promise<WorkerResponse> {
  try {
    const wb = XLSX.read(req.arrayBuffer, { type: 'array' });
    if (!wb.SheetNames.length) return buildError('Excel dosyasında sayfa bulunamadı.');
    const sheetName = wb.SheetNames[Math.min(0, wb.SheetNames.length - 1)];
    const ws = wb.Sheets[sheetName];
    const arr: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    if (!arr.length) return buildError('Excel dosyası boş görünüyor.');

    const headersRow = arr[0].map((h) => safeString(h));
    const detect = detectColumnMapping(headersRow);

    // Cache so compute is cheap.
    cached = {
      headers: headersRow,
      rows: arr,
    };

    if (detect.missingEssential.length) {
      return {
        kind: 'needsMapping',
        headers: headersRow,
        detected: detect.mapping,
        missingEssential: detect.missingEssential,
      };
    }

    // Auto-detect succeeded.
    const mapping = detect.mapping as ColumnMapping;
    const result = computeAnalysis(mapping, req.asOfISO, req.persistedTransactions);
    return {
      kind: 'result',
      analysis: result.analysis,
      warnings: lastWarnings.length ? lastWarnings : undefined,
      persistedTransactions: result.persistedTransactions,
    };
  } catch (e: any) {
    return buildError('Excel işlenemedi.', e?.message ? String(e.message) : undefined);
  }
}

async function handleCompute(req: Extract<WorkerRequest, { kind: 'compute' }>): Promise<WorkerResponse> {
  try {
    if (!cached) return buildError('Önce dosya tespiti (detect) yapılmalı.');
    // Validate mapping indices exist within header length.
    const headerLen = cached.headers.length;
    const checkIndex = (idx: number) => Number.isInteger(idx) && idx >= 0 && idx < headerLen;
    const missing: string[] = [];
    if (!checkIndex(req.mapping.customerId)) missing.push('customerId');
    if (!checkIndex(req.mapping.transactionDate)) missing.push('transactionDate');
    if (!checkIndex(req.mapping.packageName)) missing.push('packageName');
    if (!checkIndex(req.mapping.amount)) missing.push('amount');
    if (req.mapping.customerName != null && !checkIndex(req.mapping.customerName)) missing.push('customerName');
    if (req.mapping.customerEmail != null && !checkIndex(req.mapping.customerEmail)) missing.push('customerEmail');
    if (req.mapping.discountCode != null && !checkIndex(req.mapping.discountCode)) missing.push('discountCode');
    if (missing.length) {
      return buildError('Kolon eşleme hatalı.', `Eksik/Geçersiz: ${missing.join(', ')}`);
    }
    const result = computeAnalysis(req.mapping, req.asOfISO, req.persistedTransactions);
    return {
      kind: 'result',
      analysis: result.analysis,
      warnings: lastWarnings.length ? lastWarnings : undefined,
      persistedTransactions: result.persistedTransactions,
    };
  } catch (e: any) {
    return buildError('Analiz sırasında hata oluştu.', e?.message ? String(e.message) : undefined);
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  // PostMessage results synchronously via async handler.
  if (req.kind === 'detect') {
    handleDetect(req).then((res) => self.postMessage(res));
    return;
  }

  if (req.kind === 'compute') {
    handleCompute(req).then((res) => self.postMessage(res));
    return;
  }
};

