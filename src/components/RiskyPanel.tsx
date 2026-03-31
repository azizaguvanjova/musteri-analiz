import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CustomerMetrics, RiskStatus } from '../types/analysis';
import { formatCurrencyTRY, formatNumber } from '../utils/format';
import { CustomerTable } from './CustomerTable';
import { MetricCard } from './MetricCard';

const riskyOrder: RiskStatus[] = ['Kaybolmuş', 'Yüksek Risk', 'Orta Risk'];

export function RiskyPanel(props: { customers: CustomerMetrics[] }) {
  const customers = props.customers ?? [];
  const totalRevenueAtRisk = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const avgRevenueAtRisk = customers.length ? totalRevenueAtRisk / customers.length : 0;
  const lostCount = customers.filter((c) => c.riskStatus === 'Kaybolmuş').length;

  const riskBuckets = riskyOrder
    .map((status) => ({
      status,
      value: customers.filter((c) => c.riskStatus === status).length,
    }))
    .filter((row) => row.value > 0);

  const frequencyRows = customers.reduce<Record<string, number>>((acc, c) => {
    acc[c.frequency] = (acc[c.frequency] ?? 0) + 1;
    return acc;
  }, {});

  const topFrequency = Object.entries(frequencyRows).sort((a, b) => b[1] - a[1])[0];
  const topRiskPackage = customers
    .flatMap((c) => c.preferredPackages)
    .reduce<Record<string, number>>((acc, p) => {
      acc[p.packageName] = (acc[p.packageName] ?? 0) + p.quantity;
      return acc;
    }, {});
  const topPackageEntry = Object.entries(topRiskPackage).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Riskli Müşteri" value={formatNumber(customers.length)} hint="Orta Risk + Yüksek Risk + Kaybolmuş" />
        <MetricCard title="Riskteki Toplam Gelir" value={formatCurrencyTRY(totalRevenueAtRisk)} />
        <MetricCard title="Kişi Başı Risk Geliri" value={formatCurrencyTRY(avgRevenueAtRisk)} />
        <MetricCard title="Kaybolmuş Müşteri" value={formatNumber(lostCount)} hint={customers.length ? `%${((lostCount / customers.length) * 100).toFixed(1)}` : '%0'} />
      </div>

      <div className="rounded-2xl border border-rose-100 bg-gradient-to-br from-white via-rose-50/60 to-orange-50/50 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Risk Yoğunluğu</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              En kritik segmentleri ve aksiyon önceliğini gösterir.
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-white/80 px-3 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-slate-900/70 dark:text-rose-300">
            Kritik Frekans: {topFrequency ? `${topFrequency[0]} (${topFrequency[1]})` : '-'}
          </div>
        </div>

        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={riskBuckets} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fecdd3" strokeOpacity={0.45} />
              <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#7f1d1d' }} />
              <YAxis tick={{ fontSize: 12, fill: '#9f1239' }} />
              <Tooltip formatter={(value: unknown) => [formatNumber(Number(value)), 'Müşteri']} />
              <Bar dataKey="value" radius={[8, 8, 0, 0]} fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 rounded-xl border border-rose-200/80 bg-white/80 p-3 text-xs text-rose-800 dark:border-rose-900/40 dark:bg-slate-900/70 dark:text-rose-200">
          En çok riskte görülen paket: <span className="font-semibold">{topPackageEntry ? `${topPackageEntry[0]} (${topPackageEntry[1]} adet)` : '-'}</span>
        </div>
      </div>

      <CustomerTable data={customers} enableFilters={false} />
    </div>
  );
}
