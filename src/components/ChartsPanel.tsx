import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthRevenueRow, RiskDistributionRow, YearRevenueRow } from '../types/analysis';
import { formatCurrencyTRY } from '../utils/format';

const riskColors: Record<string, string> = {
  'Düşük Risk': '#22c55e',
  'Orta Risk': '#f59e0b',
  'Yüksek Risk': '#ef4444',
  'Kaybolmuş': '#94a3b8',
};

export function ChartsPanel(props: {
  yearlyRevenue: YearRevenueRow[];
  monthlyRevenue: MonthRevenueRow[];
  riskDistribution: RiskDistributionRow[];
}) {
  const { yearlyRevenue, monthlyRevenue, riskDistribution } = props;
  const highestYearRevenue = Math.max(...yearlyRevenue.map((r) => r.revenue), 1);
  const highestMonthRevenue = Math.max(...monthlyRevenue.map((r) => r.revenue), 1);
  const totalRisk = riskDistribution.reduce((acc, r) => acc + r.value, 0);

  const pieData = riskDistribution.map((r) => ({
    name: r.label,
    value: r.value,
    pct: totalRisk ? Math.round((r.value / totalRisk) * 100) : 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white via-blue-50/60 to-indigo-50/60 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 lg:col-span-2">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">Yıllık Gelir</div>
              <div className="mt-1 text-xs text-slate-500">Gelir (müşteri işlemleri toplamı)</div>
            </div>
            <div className="rounded-xl border border-blue-200/80 bg-white/80 px-3 py-1 text-xs font-semibold text-blue-700 backdrop-blur dark:border-blue-500/30 dark:bg-slate-900/70 dark:text-blue-300">
              En yüksek: {formatCurrencyTRY(highestYearRevenue)}
            </div>
          </div>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyRevenue} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" strokeOpacity={0.35} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tickFormatter={(v) => formatCurrencyTRY(Number(v))} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(59,130,246,0.08)' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #bfdbfe', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }}
                  formatter={(v: any) => formatCurrencyTRY(Number(v ?? 0))}
                  labelFormatter={(label) => `${label} yılı`}
                />
                <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                  {yearlyRevenue.map((row) => (
                    <Cell
                      key={String(row.year)}
                      fill={`rgba(59,130,246,${0.5 + (row.revenue / highestYearRevenue) * 0.45})`}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white via-emerald-50/60 to-cyan-50/60 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">Risk Dağılımı</div>
          <div className="mt-1 text-xs text-slate-500">Müşteri bazında</div>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #86efac', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }}
                  formatter={(v: any, name: any) => [`${Number(v ?? 0)} müşteri`, String(name ?? '')]}
                />
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius="50%" outerRadius="78%" paddingAngle={2}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={riskColors[entry.name] ?? '#64748b'} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {pieData.map((entry) => (
              <div key={entry.name} className="rounded-lg border border-slate-200 bg-white/70 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900/60">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: riskColors[entry.name] ?? '#64748b' }} />
                  <span className="font-medium text-slate-700 dark:text-slate-200">{entry.name}</span>
                </div>
                <div className="mt-1 text-slate-500 dark:text-slate-400">
                  {entry.value} kisi - %{entry.pct}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-white via-violet-50/60 to-fuchsia-50/60 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <div className="text-sm font-semibold text-slate-900 dark:text-white">Aylık Gelir</div>
        <div className="mt-1 text-xs text-slate-500">Ay bazında sıralı gelir</div>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyRevenue}
              margin={{ top: 10, right: 10, left: 10, bottom: 40 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" strokeOpacity={0.35} />
              <XAxis
                dataKey="monthLabel"
                interval={0}
                tick={{ fontSize: 10, fill: '#475569' }}
                angle={-45}
                textAnchor="end"
                height={100}
              />
              <YAxis tickFormatter={(v) => formatCurrencyTRY(Number(v))} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                cursor={{ fill: 'rgba(139,92,246,0.08)' }}
                contentStyle={{ borderRadius: 12, border: '1px solid #ddd6fe', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }}
                formatter={(v: any) => formatCurrencyTRY(Number(v ?? 0))}
              />
              <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                {monthlyRevenue.map((row) => (
                  <Cell
                    key={row.monthLabel}
                    fill={`rgba(139,92,246,${0.45 + (row.revenue / highestMonthRevenue) * 0.5})`}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

