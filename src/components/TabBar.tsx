import type { ReactNode } from 'react';

export type TabKey = 'ozet' | 'customers' | 'packages' | 'charts' | 'risky' | 'loyal';

export interface TabItem {
  key: TabKey;
  label: string;
  badge?: ReactNode;
}

export function TabBar(props: {
  items: TabItem[];
  value: TabKey;
  onChange: (next: TabKey) => void;
}) {
  const { items, value, onChange } = props;
  return (
    <div className="w-full overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      <div className="flex min-w-max items-end gap-2 px-2">
        {items.map((item) => {
          const active = item.key === value;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange(item.key)}
              className={[
                'relative whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              <div className="flex items-center gap-2">
                <span>{item.label}</span>
                {item.badge ? <span className="text-xs text-slate-500">{item.badge}</span> : null}
              </div>
              {active ? (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded bg-indigo-500" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

