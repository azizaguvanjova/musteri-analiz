import { Pie, PieChart, ResponsiveContainer, Cell } from 'recharts';
import type { AnalysisResult } from '../types/analysis';
import { MetricCard } from './MetricCard';

const riskColors: Record<string, string> = {
  'Düşük Risk': '#22c55e',
  'Orta Risk': '#f59e0b',
  'Yüksek Risk': '#ef4444',
  'Kaybolmuş': '#94a3b8',
};

export function SummaryPanel(props: { analysis: AnalysisResult }) {
  const a = props.analysis;
  const pieData = a.riskDistribution.map((r) => ({
    name: r.label,
    value: r.value,
  }));

  const totalCustomers = a.summary.totalCustomers;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Toplam Müşteri"
          value={`${a.summary.totalCustomers}`}
          hint={`Aktif Abonelik: ${a.summary.activeSubscriptions}`}
        />
        <MetricCard
          title="Toplam Ücretsiz Deneme"
          value={`${a.summary.totalFreeTrials}`}
          hint={`Aktif: ${a.summary.activeFreeTrials} • Satın Alan: ${a.summary.convertedFromTrials} • Kaybolmuş: ${a.summary.lostFreeTrials}`}
        />
        <MetricCard title="Toplam Gelir" value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(a.summary.totalRevenue)} />
        <MetricCard
          title="Ortalama Sipariş Değeri"
          value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(a.summary.averageOrderValue)}
        />
        <MetricCard
          title="Ortalama Harcama (Müşteri)"
          value={new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(a.summary.avgSpentPerCustomer)}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 lg:flex lg:items-center lg:justify-between lg:gap-6">
        <div className="w-full">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Risk Dağılımı (Müşteri Bazında)</div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Toplam: {totalCustomers} müşteri</div>
          <div className="mt-3">
            <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">Müşteri Bazında</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {a.riskDistribution.map((r) => (
                <div key={`c-${r.label}`} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/40">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: riskColors[r.label] }} />
                  <div className="text-xs text-slate-700 dark:text-slate-200">
                    <div className="font-semibold">{r.value}</div>
                    <div className="text-slate-500">{r.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 h-64 w-full sm:mt-0 sm:h-72 sm:w-72 lg:h-80 lg:w-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={2}>
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={riskColors[entry.name] ?? '#64748b'} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

