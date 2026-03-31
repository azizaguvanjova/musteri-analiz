import { Pie, PieChart, ResponsiveContainer, Tooltip, Cell } from 'recharts';
import type { CustomerMetrics } from '../types/analysis';
import { formatCurrencyTRY, formatNumber } from '../utils/format';
import { CustomerTable } from './CustomerTable';
import { MetricCard } from './MetricCard';

const loyaltyColors: Record<string, string> = {
  'Sadık': '#22c55e',
  'Çok Sadık': '#16a34a',
  'Süper Sadık': '#15803d',
};

export function LoyalPanel(props: { customers: CustomerMetrics[] }) {
  const customers = props.customers ?? [];
  const loyalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const avgOrders = customers.length ? customers.reduce((sum, c) => sum + c.totalOrders, 0) / customers.length : 0;
  const avgSpent = customers.length ? loyalRevenue / customers.length : 0;
  const growthCount = customers.filter((c) => c.trend.label === 'Artış').length;

  const pieData = ['Sadık', 'Çok Sadık', 'Süper Sadık']
    .map((label) => ({
      name: label,
      value: customers.filter((c) => c.loyaltyStatus === label).length,
    }))
    .filter((x) => x.value > 0);

  const bestPackage = customers
    .flatMap((c) => c.preferredPackages)
    .reduce<Record<string, number>>((acc, p) => {
      acc[p.packageName] = (acc[p.packageName] ?? 0) + p.revenue;
      return acc;
    }, {});
  const topPackage = Object.entries(bestPackage).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Sadık Müşteri" value={formatNumber(customers.length)} hint="Sadık + Çok Sadık + Süper Sadık" />
        <MetricCard title="Sadık Segment Geliri" value={formatCurrencyTRY(loyalRevenue)} />
        <MetricCard title="Ortalama Sipariş" value={formatNumber(avgOrders)} />
        <MetricCard
          title="Artış Trendindeki Sadıklar"
          value={formatNumber(growthCount)}
          hint={customers.length ? `%${((growthCount / customers.length) * 100).toFixed(1)}` : '%0'}
        />
      </div>

      <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white via-emerald-50/70 to-lime-50/60 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Sadakat Dağılımı</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              En değerli müşterilerin segment dağılımını gösterir.
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-white/80 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-slate-900/70 dark:text-emerald-300">
            Kişi Başı Ortalama Gelir: {formatCurrencyTRY(avgSpent)}
          </div>
        </div>

        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={90} innerRadius={55} paddingAngle={2}>
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={loyaltyColors[entry.name] ?? '#22c55e'} />
                ))}
              </Pie>
              <Tooltip formatter={(value: unknown) => [formatNumber(Number(value)), 'Müşteri']} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 rounded-xl border border-emerald-200/80 bg-white/80 p-3 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-slate-900/70 dark:text-emerald-200">
          Sadık segmentte en çok gelir üreten paket:{' '}
          <span className="font-semibold">{topPackage ? `${topPackage[0]} (${formatCurrencyTRY(topPackage[1])})` : '-'}</span>
        </div>
      </div>

      <CustomerTable data={customers} enableFilters={false} />
    </div>
  );
}
