import type { ColumnMapping } from '../types/worker';
import { useEffect, useMemo, useState } from 'react';

// NOTE: We keep this modal intentionally lightweight:
// - only mapping 4 essential columns is required
// - optional "Müşteri Adı" can be set if present

type ColumnMappingType = ColumnMapping;

const COLUMN_LABELS: Record<keyof ColumnMappingType, string> = {
  customerId: 'Müşteri ID',
  customerEmail: 'Müşteri E-posta (Opsiyonel)',
  transactionDate: 'İşlem Tarihi',
  packageName: 'Paket Adı',
  amount: 'Tutar',
  customerName: 'Müşteri Adı (Opsiyonel)',
  discountCode: 'İndirim Kodu (Opsiyonel)',
};

export function MappingModal(props: {
  open: boolean;
  headers: string[];
  missingEssential: Array<keyof ColumnMappingType>;
  detected?: Partial<ColumnMappingType>;
  onCancel: () => void;
  onSubmit: (mapping: ColumnMappingType) => void;
}) {
  const { open, headers, missingEssential, detected } = props;

  const defaultMapping = useMemo(() => {
    const base: Partial<ColumnMappingType> = detected ?? {};
    return base;
  }, [detected]);

  const [selected, setSelected] = useState<Partial<ColumnMappingType>>(defaultMapping);

  useEffect(() => {
    if (open) setSelected(defaultMapping);
  }, [open, defaultMapping]);

  if (!open) return null;

  const requiredKeys: Array<keyof ColumnMappingType> = ['customerId', 'transactionDate', 'packageName', 'amount'];

  const getValue = (key: keyof ColumnMappingType) => selected[key];

  const setValue = (key: keyof ColumnMappingType, idx: number | null) => {
    setSelected((prev) => ({ ...prev, [key]: idx }));
  };

  const missing = requiredKeys.filter((k) => missingEssential.includes(k));

  const options = headers.map((h, i) => ({
    label: h ? `${i + 1}. ${h}` : `${i + 1}. (Boş)`,
    value: i,
  }));

  const canSubmit = requiredKeys.every((k) => typeof selected[k] === 'number' && Number.isInteger(selected[k]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">Kolon Eşleme Gerekli</div>
            <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Dosyanızdaki kolon adlarını otomatik tespit edemedik. Lütfen aşağıdan eşleştirin.
            </div>
          </div>
          <button
            type="button"
            onClick={props.onCancel}
            className="rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Kapat
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {missing.map((key) => {
            const label = COLUMN_LABELS[key];
            const value = getValue(key);
            return (
              <div key={String(key)} className="grid grid-cols-1 gap-2">
                <div className="text-sm font-medium text-slate-900 dark:text-white">{label}</div>
                <select
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                  value={typeof value === 'number' ? value : ''}
                  onChange={(e) => setValue(key, e.target.value === '' ? null : Number(e.target.value))}
                >
                  <option value="">Seçiniz...</option>
                  {options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}

          <div className="grid grid-cols-1 gap-2 pt-2">
            <div className="text-sm font-medium text-slate-900 dark:text-white">{COLUMN_LABELS.customerEmail}</div>
            <select
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              value={typeof selected.customerEmail === 'number' ? selected.customerEmail : ''}
              onChange={(e) => {
                if (e.target.value === '') setValue('customerEmail', null);
                else setValue('customerEmail', Number(e.target.value));
              }}
            >
              <option value="">Kullanma</option>
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2">
            <div className="text-sm font-medium text-slate-900 dark:text-white">{COLUMN_LABELS.customerName}</div>
            <select
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              value={typeof selected.customerName === 'number' ? selected.customerName : ''}
              onChange={(e) => {
                if (e.target.value === '') setValue('customerName', null);
                else setValue('customerName', Number(e.target.value));
              }}
            >
              <option value="">Kullanma</option>
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 pt-2">
            <div className="text-sm font-medium text-slate-900 dark:text-white">{COLUMN_LABELS.discountCode}</div>
            <select
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              value={typeof selected.discountCode === 'number' ? selected.discountCode : ''}
              onChange={(e) => {
                if (e.target.value === '') setValue('discountCode', null);
                else setValue('discountCode', Number(e.target.value));
              }}
            >
              <option value="">Kullanma</option>
              {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <div className="font-semibold">Seçim Önizleme</div>
            <div className="mt-1">
              Müşteri ID: <span className="font-medium">{selected.customerId != null ? headers[selected.customerId] : '-'}</span>
            </div>
            <div>
              E-posta: <span className="font-medium">{selected.customerEmail != null ? headers[selected.customerEmail] : '-'}</span>
            </div>
            <div>
              Tarih: <span className="font-medium">{selected.transactionDate != null ? headers[selected.transactionDate] : '-'}</span>
            </div>
            <div>
              Paket: <span className="font-medium">{selected.packageName != null ? headers[selected.packageName] : '-'}</span>
            </div>
            <div>
              Tutar: <span className="font-medium">{selected.amount != null ? headers[selected.amount] : '-'}</span>
            </div>
            <div>
              İndirim Kodu:{' '}
              <span className="font-medium">{selected.discountCode != null ? headers[selected.discountCode] : '-'}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={props.onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              if (!canSubmit) return;
              props.onSubmit(selected as ColumnMappingType);
            }}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Analizi Başlat
          </button>
        </div>
      </div>
    </div>
  );
}

