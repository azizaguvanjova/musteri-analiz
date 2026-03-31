import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PackageSalesRow } from '../types/analysis';
import { formatCurrencyTRY } from '../utils/format';

export function PackageSalesPanel(props: { packageSales: PackageSalesRow[] }) {
  const rows = props.packageSales ?? [];
  const top = rows.slice(0, 8);
  const maxRevenue = Math.max(...top.map((r) => r.revenue), 1);
  const chartData = top.map((r) => ({
    name: r.packageName,
    shortName: r.packageName.length > 18 ? `${r.packageName.slice(0, 18)}...` : r.packageName,
    revenue: r.revenue,
    quantity: r.quantity,
  }));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50/60 to-violet-50/70 p-4 shadow-sm dark:border-slate-800 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Paket Satış Analizi</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              En çok gelir getiren ilk 8 paket (tam liste tablo içinde).
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200/80 bg-white/80 px-3 py-1 text-xs font-semibold text-indigo-700 backdrop-blur dark:border-indigo-500/30 dark:bg-slate-900/70 dark:text-indigo-300">
            Toplam: {rows.length} paket
          </div>
        </div>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 2, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" strokeOpacity={0.35} />
              <XAxis dataKey="shortName" interval={0} tick={{ fontSize: 11, fill: '#475569' }} angle={-15} textAnchor="end" height={74} />
              <YAxis tickFormatter={(v) => formatCurrencyTRY(Number(v))} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                cursor={{ fill: 'rgba(99,102,241,0.08)' }}
                contentStyle={{ borderRadius: 12, border: '1px solid #c7d2fe', boxShadow: '0 8px 24px rgba(15,23,42,0.08)' }}
                formatter={(v: any, _name, item: any) => [formatCurrencyTRY(Number(v ?? 0)), item?.payload?.name ?? 'Paket']}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.name ?? ''}
              />
              <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={`rgba(99,102,241,${0.45 + (entry.revenue / maxRevenue) * 0.5})`}
                    stroke="#4f46e5"
                    strokeOpacity={0.35}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-[680px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/40">
            <tr>
              <th className="px-3 py-3 text-slate-700 dark:text-slate-200">Paket</th>
              <th className="px-3 py-3 text-slate-700 dark:text-slate-200">Adet</th>
              <th className="px-3 py-3 text-slate-700 dark:text-slate-200">Gelir</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.packageName} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-3 text-slate-900 dark:text-slate-100">
                    <span className="max-w-[340px] truncate block">{r.packageName}</span>
                  </td>
                  <td className="px-3 py-3 text-slate-900 dark:text-slate-100">{r.quantity}</td>
                  <td className="px-3 py-3 text-slate-900 dark:text-slate-100">{formatCurrencyTRY(r.revenue)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="px-3 py-10 text-center text-slate-500">
                  Paket verisi yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

