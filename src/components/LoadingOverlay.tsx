export function LoadingOverlay(props: { show: boolean; text?: string }) {
  if (!props.show) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {props.text ?? 'Analiz ediliyor...'}
          </div>
        </div>
        <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          Büyük dosyalarda işlem birkaç saniye sürebilir.
        </div>
      </div>
    </div>
  );
}

