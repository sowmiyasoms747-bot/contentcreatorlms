import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/utils/cn';

export interface TabItem {
  value: string;
  label: string;
  count?: number;
}

/** Controlled tabs. Pair with useUrlParam to sync with the URL. Arrow keys move between tabs. */
export function Tabs({ items, value, onChange, className, ariaLabel }: { items: TabItem[]; value: string; onChange: (v: string) => void; className?: string; ariaLabel: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % items.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + items.length) % items.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = items.length - 1;
    if (n >= 0) {
      e.preventDefault();
      refs.current[n]?.focus();
      onChange(items[n]!.value);
    }
  };
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('-mb-px flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((t, i) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              'flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
              active ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn('rounded-full px-1.5 py-0.5 text-[11px] font-semibold', active ? 'bg-primary-soft text-primary' : 'bg-neutral-soft text-neutral')}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Segmented control (date ranges, device toggle). */
export function Segmented<T extends string>({ items, value, onChange, ariaLabel, className }: { items: { value: T; label: string; icon?: React.ReactNode }[]; value: T; onChange: (v: T) => void; ariaLabel: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('inline-flex rounded-ctl border border-line bg-surface p-0.5', className)}>
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="radio"
          aria-checked={it.value === value}
          onClick={() => onChange(it.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:size-4',
            it.value === value ? 'bg-primary text-white' : 'text-muted hover:text-ink',
          )}
        >
          {it.icon}
          {it.label}
        </button>
      ))}
    </div>
  );
}
