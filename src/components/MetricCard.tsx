export function MetricCard(props: {
  title: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="text-sm text-slate-600 dark:text-slate-300">{props.title}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
        {props.value}
      </div>
      {props.hint ? <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{props.hint}</div> : null}
    </div>
  );
}

