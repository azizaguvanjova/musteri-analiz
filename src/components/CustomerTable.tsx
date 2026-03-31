import { flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import type { CustomerMetrics, LoyaltyStatus, RiskStatus } from '../types/analysis';
import { useMemo, useState } from 'react';
import { formatCurrencyTRY } from '../utils/format';

export function CustomerTable(props: {
  data: CustomerMetrics[];
  enableFilters?: boolean;
  defaultRiskStatus?: RiskStatus | 'Tümü' | null;
  defaultLoyaltyStatus?: LoyaltyStatus | 'Tümü' | null;
}) {
  const { data, enableFilters = true } = props;

  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerMetrics | null>(null);

  const [riskStatus, setRiskStatus] = useState<RiskStatus | 'Tümü'>(
    props.defaultRiskStatus ?? 'Tümü'
  );
  const [loyaltyStatus, setLoyaltyStatus] = useState<LoyaltyStatus | 'Tümü'>(
    props.defaultLoyaltyStatus ?? 'Tümü'
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return data.filter((c) => {
      if (q) {
        const name = c.customerName ? c.customerName : '';
        const hay = `${c.customerEmail} ${c.customerId} ${name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (enableFilters && riskStatus !== 'Tümü' && c.riskStatus !== riskStatus) return false;
      if (enableFilters && loyaltyStatus !== 'Tümü' && c.loyaltyStatus !== loyaltyStatus) return false;
      return true;
    });
  }, [data, search, enableFilters, riskStatus, loyaltyStatus]);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'customerEmail',
        header: 'Müşteri E-posta',
        cell: (info: any) => {
          const row = info.row.original as CustomerMetrics;
          return (
            <div className="min-w-[220px]">
              <button
                type="button"
                onClick={() => setSelectedCustomer(row)}
                className="w-full text-left font-medium text-slate-900 underline-offset-2 hover:underline dark:text-white"
              >
                {row.customerEmail}
              </button>
              {row.customerName ? <div className="text-xs text-slate-500">{row.customerName}</div> : null}
            </div>
          );
        },
      },
      {
        accessorFn: (row: CustomerMetrics) => row.totalOrders,
        id: 'totalOrders',
        header: 'Toplam Sipariş',
        cell: (info: any) => <span>{Number(info.getValue())}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.totalSpent,
        id: 'totalSpent',
        header: 'Toplam Harcama',
        cell: (info: any) => <span>{formatCurrencyTRY(Number(info.getValue()))}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.avgSpent,
        id: 'avgSpent',
        header: 'Ortalama',
        cell: (info: any) => <span>{formatCurrencyTRY(Number(info.getValue()))}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.favoritePackage,
        id: 'favoritePackage',
        header: 'Favori Paket',
        cell: (info: any) => <span className="max-w-[220px] truncate">{String(info.getValue() ?? '')}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.frequency,
        id: 'frequency',
        header: 'Süre',
        cell: (info: any) => <span>{String(info.getValue() ?? '')}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.loyaltyStatus,
        id: 'loyaltyStatus',
        header: 'Sadık',
        cell: (info: any) => <span>{String(info.getValue() ?? '')}</span>,
      },
      {
        accessorFn: (row: CustomerMetrics) => row.riskStatus,
        id: 'riskStatus',
        header: 'Risk',
        cell: (info: any) => <span>{String(info.getValue() ?? '')}</span>,
      },
      {
        id: 'detail',
        header: 'Detay',
        cell: (info: any) => {
          const row = info.row.original as CustomerMetrics;
          return (
            <button
              type="button"
              onClick={() => setSelectedCustomer(row)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Kişi Detayı
            </button>
          );
        },
      },
    ],
    []
  );

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div className="flex-1">
          <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Ara (E-posta / ID / Ad)</div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950"
            placeholder="Örn: ali@example.com veya Ali"
          />
        </div>

        {enableFilters ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:w-[420px]">
            <div>
              <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Risk</div>
              <select
                value={riskStatus}
                onChange={(e) => setRiskStatus(e.target.value as any)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950"
              >
                <option value="Tümü">Tümü</option>
                <option value="Düşük Risk">Düşük Risk</option>
                <option value="Orta Risk">Orta Risk</option>
                <option value="Yüksek Risk">Yüksek Risk</option>
                <option value="Kaybolmuş">Kaybolmuş</option>
              </select>
            </div>
            <div>
              <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Loyalty</div>
              <select
                value={loyaltyStatus}
                onChange={(e) => setLoyaltyStatus(e.target.value as any)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950"
              >
                <option value="Tümü">Tümü</option>
                <option value="Tek Seferlik">Tek Seferlik</option>
                <option value="Dönen">Dönen</option>
                <option value="Sadık">Sadık</option>
                <option value="Çok Sadık">Çok Sadık</option>
                <option value="Süper Sadık">Süper Sadık</option>
              </select>
            </div>
          </div>
        ) : null}
      </div>

      <div className="overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-[1100px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/40">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort?.() ?? false;
                  return (
                    <th key={header.id} className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-200">
                      <div
                        className={canSort ? 'cursor-pointer select-none' : undefined}
                        onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      >
                        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort ? <span className="ml-1 text-xs text-slate-400">↕</span> : null}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-t border-slate-100 dark:border-slate-800">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-3 text-slate-900 dark:text-slate-100">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={999} className="px-3 py-8 text-center text-slate-500">
                  Sonuç bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {selectedCustomer ? <CustomerDetailModal customer={selectedCustomer} onClose={() => setSelectedCustomer(null)} /> : null}
    </div>
  );
}

type SearchNote = {
  id: string;
  dateISO: string;
  content: string;
  createdAtISO: string;
};

function notesStorageKey(customerEmail: string) {
  return `customer-analysis-notes:${customerEmail}`;
}

function readNotes(customerEmail: string): SearchNote[] {
  try {
    const raw = localStorage.getItem(notesStorageKey(customerEmail));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeNotes(customerEmail: string, notes: SearchNote[]) {
  localStorage.setItem(notesStorageKey(customerEmail), JSON.stringify(notes));
}

function CustomerDetailModal(props: {
  customer: CustomerMetrics;
  onClose: () => void;
}) {
  const { customer, onClose } = props;
  const [notes, setNotes] = useState<SearchNote[]>(() => readNotes(customer.customerEmail));
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [noteDate, setNoteDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [noteText, setNoteText] = useState('');

  const addNote = () => {
    const content = noteText.trim();
    if (!content) return;
    const next = [
      {
        id: crypto.randomUUID(),
        dateISO: noteDate,
        content,
        createdAtISO: new Date().toISOString(),
      },
      ...notes,
    ];
    setNotes(next);
    writeNotes(customer.customerEmail, next);
    setNewNoteOpen(false);
    setNoteText('');
    setNoteDate(new Date().toISOString().slice(0, 10));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-6xl overflow-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">{customer.customerEmail}</div>
            <div className="text-sm text-slate-500">
              {customer.customerName ? `${customer.customerName} - ` : ''}
              ID: {customer.customerId}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200"
          >
            Kapat
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-base font-semibold">Notlar</div>
              <button
                type="button"
                onClick={() => setNewNoteOpen(true)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Yeni Arama Kaydı
              </button>
            </div>
            {notes.length ? (
              <div className="space-y-2">
                {notes.map((note) => (
                  <div key={note.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                    <div className="mb-1 text-xs font-medium text-slate-500">{new Date(note.dateISO).toLocaleDateString('tr-TR')}</div>
                    <div>{note.content}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-slate-500">Henüz arama kaydı yok.</div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="text-base font-semibold">Analitikler</div>
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Toplam sipariş: <span className="font-medium">{customer.totalOrders}</span> - Toplam harcama:{' '}
              <span className="font-medium">{formatCurrencyTRY(customer.totalSpent)}</span>
            </div>
            <div className="mt-4 text-sm font-semibold">Önceki Satın Almalar</div>
            <div className="mt-2 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="min-w-[560px] w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/40">
                  <tr>
                    <th className="px-2 py-2">Tarih</th>
                    <th className="px-2 py-2">Paket</th>
                    <th className="px-2 py-2">Tutar</th>
                    <th className="px-2 py-2">İndirim Kodu</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.transactions.map((tx, idx) => (
                    <tr key={`${tx.dateISO}-${idx}`} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-2 py-2">{new Date(tx.dateISO).toLocaleDateString('tr-TR')}</td>
                      <td className="px-2 py-2">{tx.packageName}</td>
                      <td className="px-2 py-2">{formatCurrencyTRY(tx.amount)}</td>
                      <td className="px-2 py-2">{tx.discountCode || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {newNoteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-950">
            <div className="text-base font-semibold">Yeni Arama Kaydı</div>
            <div className="mt-3">
              <div className="text-sm font-medium">Tarih</div>
              <input
                type="date"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
            <div className="mt-3">
              <div className="text-sm font-medium">Müşteriyle Ne Konuşuldu?</div>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={6}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950"
                placeholder="Görüşme notlarını buraya yazın..."
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewNoteOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-800"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={addNote}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

