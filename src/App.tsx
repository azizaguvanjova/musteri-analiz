import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import type { AnalysisResult } from './types/analysis';
import type { ColumnMapping, WorkerResponse } from './types/worker';
import { ChartsPanel } from './components/ChartsPanel';
import { CustomerTable } from './components/CustomerTable';
import { DropFileZone } from './components/DropFileZone';
import { LoadingOverlay } from './components/LoadingOverlay';
import { LoyalPanel } from './components/LoyalPanel';
import { MappingModal } from './components/MappingModal';
import { PackageSalesPanel } from './components/PackageSalesPanel';
import { RiskyPanel } from './components/RiskyPanel';
import { SummaryPanel } from './components/SummaryPanel';
import { TabBar, type TabKey } from './components/TabBar';

const STORAGE_KEY = 'customer-analysis-transactions-v1';

function getBaseName(fileName: string) {
  return fileName.replace(/\.(xlsx|xls)$/i, '');
}

function readPersistedTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function downloadExcelReport(analysis: AnalysisResult, originalFileName: string) {
  const base = getBaseName(originalFileName);
  const now = new Date();
  const fileName = `${base}-müşteri-analiz-rapor-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}.xlsx`;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Özet
  const s = analysis.summary;
  const riskRows = analysis.riskDistribution.map((r) => [r.label, r.value]);
  const monthlyRiskRows = analysis.monthlyRiskDistribution.map((r) => [r.label, r.value]);
  const yearlyRiskRows = analysis.yearlyRiskDistribution.map((r) => [r.label, r.value]);
  const summaryAOA: any[][] = [
    ['Özet', ''],
    ['Toplam Müşteri', s.totalCustomers],
    ['Aktif Abonelik', s.activeSubscriptions],
    ['Toplam Ücretsiz Deneme', s.totalFreeTrials],
    ['Aktif Ücretsiz Deneme', s.activeFreeTrials],
    ['Ücretsiz Deneme Sonrası Paket Alanlar', s.convertedFromTrials],
    ['Ücretsiz Deneme Kaybolmuşlar', s.lostFreeTrials],
    ['Toplam Sipariş (İşlem Adedi)', s.totalOrders],
    ['Toplam Gelir', s.totalRevenue],
    ['Ortalama Sipariş Değeri', s.averageOrderValue],
    ['Müşteri Başına Ortalama Harcama', s.avgSpentPerCustomer],
    [''],
    ['Risk Dağılımı (Müşteri Bazında)', ''],
    ['Kategori', 'Müşteri Sayısı'],
    ...riskRows,
    [''],
    ['Risk Dağılımı - Aylık Paketler', ''],
    ['Kategori', 'Müşteri Sayısı'],
    ...monthlyRiskRows,
    [''],
    ['Risk Dağılımı - Yıllık Paketler', ''],
    ['Kategori', 'Müşteri Sayısı'],
    ...yearlyRiskRows,
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryAOA);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Özet');

  // Sheet 2: Müşteriler
  const customerSheetRows = analysis.customers.map((c) => ({
    'Müşteri E-posta': c.customerEmail,
    'Müşteri ID': c.customerId,
    'Toplam Sipariş': c.totalOrders,
    'Toplam Harcama': c.totalSpent,
    'Ortalama Harcama': c.avgSpent,
    'Favori Paket': c.favoritePackage,
    'Tercih Edilen Paketler': c.preferredPackages
      .slice()
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .map((p) => `${p.packageName} (${p.quantity})`)
      .join(', '),
    'Frekans': c.frequency,
    'Trend': `${c.trend.label} (${c.trend.pctChange.toFixed(1)}%)`,
    'Sadakat Durumu': c.loyaltyStatus,
    'Risk Durumu': c.riskStatus,
  }));

  const customerSheet = XLSX.utils.json_to_sheet(customerSheetRows, {
    header: [
      'Müşteri E-posta',
      'Müşteri ID',
      'Toplam Sipariş',
      'Toplam Harcama',
      'Ortalama Harcama',
      'Favori Paket',
      'Tercih Edilen Paketler',
      'Frekans',
      'Trend',
      'Sadakat Durumu',
      'Risk Durumu',
    ],
  });
  XLSX.utils.book_append_sheet(wb, customerSheet, 'Müşteriler');

  // Sheet 3: Paketler
  const packageSheetRows = analysis.packageSales.map((p) => ({
    'Paket': p.packageName,
    'Adet': p.quantity,
    'Gelir': p.revenue,
  }));
  const packageSheet = XLSX.utils.json_to_sheet(packageSheetRows, {
    header: ['Paket', 'Adet', 'Gelir'],
  });
  XLSX.utils.book_append_sheet(wb, packageSheet, 'Paketler');

  // Sheet 4: Risk Dağılımı
  const riskSheetRows = analysis.riskDistribution.map((r) => ({
    'Risk Kategorisi': r.label,
    'Müşteri Sayısı': r.value,
  }));
  const riskSheet = XLSX.utils.json_to_sheet(riskSheetRows, {
    header: ['Risk Kategorisi', 'Müşteri Sayısı'],
  });
  XLSX.utils.book_append_sheet(wb, riskSheet, 'Risk Dağılımı');

  XLSX.writeFile(wb, fileName);
}

export default function App() {
  const workerRef = useRef<Worker | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [asOfISO, setAsOfISO] = useState<string>('');

  const [activeTab, setActiveTab] = useState<TabKey>('ozet');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  const [headers, setHeaders] = useState<string[]>([]);
  const [missingEssential, setMissingEssential] = useState<Array<keyof ColumnMapping>>([]);
  const [detectedMapping, setDetectedMapping] = useState<Partial<ColumnMapping>>({});
  const [mappingModalOpen, setMappingModalOpen] = useState(false);

  const [warnings, setWarnings] = useState<string[]>([]);
  const [persistedCount, setPersistedCount] = useState<number>(0);

  useEffect(() => {
    setPersistedCount(readPersistedTransactions().length);
  }, []);

  const reset = useCallback(() => {
    setFileName('');
    setAsOfISO('');
    setActiveTab('ozet');
    setLoading(false);
    setError(null);
    setAnalysis(null);
    setHeaders([]);
    setMissingEssential([]);
    setDetectedMapping({});
    setMappingModalOpen(false);
    setWarnings([]);
  }, []);

  useEffect(() => {
    // Create worker once.
    const w = new Worker(new URL('./workers/parser.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    w.onmessage = (event) => {
      const res = event.data as WorkerResponse;
      if (res.kind === 'needsMapping') {
        setHeaders(res.headers);
        setMissingEssential(res.missingEssential as Array<keyof ColumnMapping>);
        setDetectedMapping(res.detected ?? {});
        setMappingModalOpen(true);
        setLoading(false);
        setWarnings([]);
        return;
      }

      if (res.kind === 'result') {
        setAnalysis(res.analysis);
        setWarnings(res.warnings ?? []);
        if (res.persistedTransactions) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(res.persistedTransactions));
          setPersistedCount(res.persistedTransactions.length);
        }
        setLoading(false);
        setMappingModalOpen(false);
        setError(null);
        setActiveTab('ozet');
        return;
      }

      if (res.kind === 'error') {
        setLoading(false);
        setError(`${res.message}${res.details ? `\n${res.details}` : ''}`);
        setMappingModalOpen(false);
        return;
      }
    };

    return () => {
      w.terminate();
    };
  }, []);

  const runDetect = useCallback(
    async (file: File) => {
      reset();
      setFileName(file.name);
      setWarnings([]);
      setLoading(true);
      setError(null);

      const buf = await file.arrayBuffer();
      const iso = new Date().toISOString();
      setAsOfISO(iso);
      const persistedTransactions = readPersistedTransactions();

      const req = {
        kind: 'detect',
        arrayBuffer: buf,
        asOfISO: iso,
        persistedTransactions,
        sheetIndex: 0,
      } as const;
      workerRef.current?.postMessage(req as any, [buf]);
    },
    [reset]
  );

  const submitMapping = useCallback(
    (mapping: ColumnMapping) => {
      setMappingModalOpen(false);
      setLoading(true);
      setError(null);
      const persistedTransactions = readPersistedTransactions();

      const req = { kind: 'compute', asOfISO: asOfISO, mapping, persistedTransactions, sheetIndex: 0 } as const;
      workerRef.current?.postMessage(req as any);
    },
    [asOfISO]
  );

  const clearPersistedData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setPersistedCount(0);
  }, []);

  const riskyCustomers = useMemo(() => {
    if (!analysis) return [];
    return analysis.customers.filter(
      (c) => c.riskStatus === 'Orta Risk' || c.riskStatus === 'Yüksek Risk' || c.riskStatus === 'Kaybolmuş'
    );
  }, [analysis]);

  const loyalCustomers = useMemo(() => {
    if (!analysis) return [];
    return analysis.customers.filter(
      (c) => c.loyaltyStatus === 'Sadık' || c.loyaltyStatus === 'Çok Sadık' || c.loyaltyStatus === 'Süper Sadık'
    );
  }, [analysis]);

  const tabItems = useMemo(() => {
    const totalCustomers = analysis?.summary.totalCustomers ?? 0;
    const riskyCount = riskyCustomers.length;
    const loyalCount = loyalCustomers.length;
    return [
      { key: 'ozet' as const, label: 'Özet' },
      { key: 'customers' as const, label: 'Müşteriler', badge: totalCustomers ? `${totalCustomers}` : undefined },
      { key: 'packages' as const, label: 'Paketler' },
      { key: 'charts' as const, label: 'Grafikler' },
      { key: 'risky' as const, label: 'Riskli', badge: riskyCount ? `${riskyCount}` : undefined },
      { key: 'loyal' as const, label: 'Sadık', badge: loyalCount ? `${loyalCount}` : undefined },
    ];
  }, [analysis, loyalCustomers.length, riskyCustomers.length]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <LoadingOverlay show={loading} />
      <MappingModal
        open={mappingModalOpen}
        headers={headers}
        missingEssential={missingEssential}
        detected={detectedMapping}
        onCancel={() => setMappingModalOpen(false)}
        onSubmit={submitMapping}
      />

      <div className="mx-auto max-w-6xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-2xl font-bold tracking-tight">Müşteri Analizi</div>
            <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Excel yükleyin, müşteri metriklerini (sadakat, churn riski, trend) otomatik çıkarın.
            </div>
          </div>

          <div className="flex items-center gap-2">
            {analysis ? (
              <>
                <button
                  type="button"
                  onClick={() => downloadExcelReport(analysis, fileName)}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Excel Raporu İndir
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                >
                  Yeni Dosya
                </button>
                <button
                  type="button"
                  onClick={clearPersistedData}
                  className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-950 dark:text-rose-300"
                >
                  Kayıtlı Veriyi Temizle
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                >
                  Sıfırla
                </button>
                <button
                  type="button"
                  onClick={clearPersistedData}
                  className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-950 dark:text-rose-300"
                >
                  Kayıtlı Veriyi Temizle
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          {!analysis ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-center">
              <DropFileZone onFile={runDetect} onError={(m) => setError(m)} />
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/30">
                <div className="text-sm font-semibold">Nasıl çalışır?</div>
                <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  <div>1) Excel yükleyin (drag & drop veya seçim).</div>
                  <div className="mt-1">2) Kolon adlarını otomatik tespit eder.</div>
                  <div className="mt-1">3) Gerekirse manuel eşleme yaparsınız.</div>
                  <div className="mt-1">4) 6 sekmede sonuçları görürsünüz ve rapor indirirsiniz.</div>
                </div>
                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Beklenen kolonlar: `Müşteri ID`, `Tarih`, `Paket`, `Tutar`. (Excel 5-6 kolondan oluşabilir.)
                  E-posta kolonu varsa müşteri eşleşmeleri e-posta üzerinden yapılır.
                </div>
              </div>
            </div>
          ) : (
            <>
              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                  {error.split('\n').map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              ) : null}

              {warnings.length ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/30 dark:bg-amber-900/20">
                  <div className="font-semibold">Uyarılar</div>
                  <div className="mt-1 text-xs text-amber-800 dark:text-amber-200">
                    Geçersiz satırlar atlandı. (İlk {Math.min(5, warnings.length)} uyarı)
                  </div>
                  <div className="mt-2 space-y-1">
                    {warnings.slice(0, 5).map((w, i) => (
                      <div key={i} className="truncate">
                        - {w}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-5">
                <TabBar
                  items={tabItems}
                  value={activeTab}
                  onChange={(k) => setActiveTab(k)}
                />
              </div>

              <div className="mt-4">
                {activeTab === 'ozet' && analysis ? <SummaryPanel analysis={analysis} /> : null}
                {activeTab === 'customers' && analysis ? (
                  <CustomerTable data={analysis.customers} enableFilters defaultRiskStatus="Tümü" defaultLoyaltyStatus="Tümü" />
                ) : null}
                {activeTab === 'packages' && analysis ? <PackageSalesPanel packageSales={analysis.packageSales} /> : null}
                {activeTab === 'charts' && analysis ? (
                  <ChartsPanel
                    yearlyRevenue={analysis.yearlyRevenue}
                    monthlyRevenue={analysis.monthlyRevenue}
                    riskDistribution={analysis.riskDistribution}
                  />
                ) : null}
                {activeTab === 'risky' && analysis ? (
                  <RiskyPanel customers={riskyCustomers} />
                ) : null}
                {activeTab === 'loyal' && analysis ? (
                  <LoyalPanel customers={loyalCustomers} />
                ) : null}
              </div>
            </>
          )}
        </div>

        <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Yalnızca frontend çalışır. Dosyalarınız tarayıcıda işlenir, sunucuya gönderilmez. Kayıtlı işlem sayısı: {persistedCount}.
        </div>
      </div>
    </div>
  );
}
